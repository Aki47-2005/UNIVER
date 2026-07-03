import {
  PR_STATUS,
  APPROVAL_DECISION,
  ROLE_TO_PENDING_STATUS,
  ROLES,
  AUDIT_ACTIONS,
} from '../config/constants.js';
import { computePurchaseCost } from './costEngine.js';
import { nextReferenceNumber, nextPoNumber } from './referenceService.js';
import { recordAudit } from './auditService.js';
import { notify } from './notificationService.js';
import { postPaymentToCBS } from './cbsService.js';
import { ApprovalChainConfig } from '../models/ApprovalChainConfig.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { User } from '../models/User.js';

/* -------------------------------------------------------------------------- */
/*  Pure decision logic (unit-tested — no I/O)                                 */
/* -------------------------------------------------------------------------- */

// The pending status representing whose queue the request sits in for a stage.
export function statusForStageIndex(chainStages, index) {
  const role = chainStages[index];
  const status = ROLE_TO_PENDING_STATUS[role];
  if (!status) throw new Error(`Stage role ${role} is not a valid approver role`);
  return status;
}

export function isFinalStage(chainStages, index) {
  return index === chainStages.length - 1;
}

/**
 * Enforce segregation of duties (NFR-06): the initiator of a request may never
 * act as an approver on that same request. Throws with a 403-style flag.
 */
export function assertSegregationOfDuties(request, actingUserId) {
  const initiator = request.initiatedBy?._id || request.initiatedBy;
  if (String(initiator) === String(actingUserId)) {
    const err = new Error('Segregation of duties: the initiator cannot approve their own request');
    err.status = 403;
    throw err;
  }
}

/**
 * Determine whether `user` is authorized to act on the current stage, either as
 * the stage's own role or as an active delegate of a user holding that role.
 * `delegators` is the list of users who hold requiredRole and have delegated to
 * this user.
 */
export function canActOnStage({ user, requiredRole, delegators = [] }) {
  if (user.role === requiredRole) return { allowed: true, viaDelegation: false };
  const isDelegate = delegators.some(
    (d) => d.delegationActive && String(d.delegateTo) === String(user._id || user.id)
  );
  if (isDelegate) return { allowed: true, viaDelegation: true };
  return { allowed: false, viaDelegation: false };
}

/**
 * Compute the resulting request state after a decision, without persisting.
 * Returns { status, currentStageIndex, isFullyApproved }.
 */
export function computeNextState({ decision, chainStages, currentStageIndex }) {
  if (decision === APPROVAL_DECISION.REJECT) {
    return { status: PR_STATUS.REJECTED, currentStageIndex, isFullyApproved: false };
  }
  if (decision === APPROVAL_DECISION.RETURN) {
    return { status: PR_STATUS.RETURNED, currentStageIndex, isFullyApproved: false };
  }
  // APPROVE
  if (isFinalStage(chainStages, currentStageIndex)) {
    return { status: PR_STATUS.FULLY_APPROVED, currentStageIndex, isFullyApproved: true };
  }
  const nextIndex = currentStageIndex + 1;
  return {
    status: statusForStageIndex(chainStages, nextIndex),
    currentStageIndex: nextIndex,
    isFullyApproved: false,
  };
}

/* -------------------------------------------------------------------------- */
/*  Orchestration (I/O) helpers                                               */
/* -------------------------------------------------------------------------- */

export async function getChainStages() {
  const cfg = await ApprovalChainConfig.getActive();
  return cfg.stages;
}

/**
 * Submit a draft/returned request: (re)compute costs, assign a reference number
 * (once), route to the first approver in the chain.
 */
export async function submitRequest({ request, actor, sourceIp }) {
  if (![PR_STATUS.DRAFT, PR_STATUS.RETURNED].includes(request.status)) {
    const err = new Error(`Request in status ${request.status} cannot be submitted`);
    err.status = 400;
    throw err;
  }
  const { items, totalCost } = computePurchaseCost(request.lineItems.map((li) => li.toObject?.() || li));
  request.lineItems = items;
  request.totalCost = totalCost;

  const chainStages = await getChainStages();
  if (!request.referenceNumber) {
    request.referenceNumber = await nextReferenceNumber();
  }
  request.currentStageIndex = 0;
  request.status = statusForStageIndex(chainStages, 0);
  request.submittedAt = new Date();
  request.timeline.push({
    stage: 'PROCUREMENT_OFFICER',
    actor: actor._id,
    actorName: actor.fullName,
    action: AUDIT_ACTIONS.PR_SUBMIT,
    fromStatus: PR_STATUS.DRAFT,
    toStatus: request.status,
    at: new Date(),
  });
  await request.save();

  await recordAudit({
    actor,
    action: AUDIT_ACTIONS.PR_SUBMIT,
    entityType: 'PurchaseRequest',
    entityId: request._id,
    after: { status: request.status, totalCost, referenceNumber: request.referenceNumber },
    sourceIp,
  });

  await notifyStageApprovers(request, chainStages);
  return request;
}

/**
 * Apply an approval decision to a request currently awaiting the acting user's
 * stage. Enforces segregation of duties and delegation, updates state, writes
 * the timeline + audit log, and (on full approval) generates the PO and posts
 * to CBS.
 */
export async function decide({ request, actor, decision, comment, sourceIp }) {
  const pendingStatuses = [PR_STATUS.PENDING_ED, PR_STATUS.PENDING_CFO, PR_STATUS.PENDING_MD];
  if (!pendingStatuses.includes(request.status)) {
    const err = new Error(`Request in status ${request.status} is not awaiting approval`);
    err.status = 400;
    throw err;
  }
  if ((decision === APPROVAL_DECISION.REJECT || decision === APPROVAL_DECISION.RETURN) && !comment?.trim()) {
    const err = new Error('A comment is mandatory when rejecting or returning a request');
    err.status = 400;
    throw err;
  }

  assertSegregationOfDuties(request, actor._id);

  const chainStages = await getChainStages();
  const requiredRole = chainStages[request.currentStageIndex];

  const delegators = await User.find({ role: requiredRole, delegationActive: true }).select('delegateTo delegationActive');
  const { allowed, viaDelegation } = canActOnStage({ user: actor, requiredRole, delegators });
  if (!allowed) {
    const err = new Error('You are not authorized to act on the current approval stage');
    err.status = 403;
    throw err;
  }

  const fromStatus = request.status;
  const next = computeNextState({ decision, chainStages, currentStageIndex: request.currentStageIndex });

  const actionMap = {
    [APPROVAL_DECISION.APPROVE]: AUDIT_ACTIONS.PR_APPROVE,
    [APPROVAL_DECISION.REJECT]: AUDIT_ACTIONS.PR_REJECT,
    [APPROVAL_DECISION.RETURN]: AUDIT_ACTIONS.PR_RETURN,
  };

  request.status = next.status;
  request.currentStageIndex = next.currentStageIndex;
  request.timeline.push({
    stage: requiredRole,
    actor: actor._id,
    actorName: viaDelegation ? `${actor.fullName} (delegate)` : actor.fullName,
    action: actionMap[decision],
    fromStatus,
    toStatus: next.status,
    comment,
    at: new Date(),
  });

  if (decision === APPROVAL_DECISION.REJECT) {
    request.rejectedAt = new Date();
    request.rejectionReason = comment;
  }
  if (next.isFullyApproved) {
    request.fullyApprovedAt = new Date();
  }
  await request.save();

  await recordAudit({
    actor,
    action: actionMap[decision],
    entityType: 'PurchaseRequest',
    entityId: request._id,
    before: { status: fromStatus },
    after: { status: next.status, comment },
    sourceIp,
  });

  // Notify initiator of every material change (FR-19).
  await notifyInitiator(request, decision, comment);

  if (next.isFullyApproved) {
    await finalizeApprovedRequest({ request, actor, sourceIp });
  } else if (decision === APPROVAL_DECISION.APPROVE) {
    await notifyStageApprovers(request, chainStages);
  }

  return request;
}

/**
 * On full approval: generate the Purchase Order (FR-20) and post the payment to
 * the CBS with retry (FR-21, NFR-09).
 */
export async function finalizeApprovedRequest({ request, actor, sourceIp }) {
  const poNumber = await nextPoNumber();

  // Extract approver ids from the timeline for the PO record.
  const approverByRole = {};
  for (const t of request.timeline) {
    if (t.action === AUDIT_ACTIONS.PR_APPROVE) approverByRole[t.stage] = t.actor;
  }

  const po = await PurchaseOrder.create({
    poNumber,
    purchaseRequest: request._id,
    referenceNumber: request.referenceNumber,
    vendor: request.vendor,
    vendorName: request.vendorName,
    lineItems: request.lineItems.map((li) => ({
      description: li.description,
      quantity: li.quantity,
      unitPrice: li.unitPrice,
      extendedCost: li.extendedCost,
    })),
    totalCost: request.totalCost,
    approvedBy: {
      ed: approverByRole[ROLES.EXECUTIVE_DIRECTOR],
      cfo: approverByRole[ROLES.CHIEF_FINANCE_OFFICER],
      md: approverByRole[ROLES.MANAGING_DIRECTOR],
    },
    mdApprovalAt: request.fullyApprovedAt,
  });

  await recordAudit({
    actor,
    action: AUDIT_ACTIONS.PO_GENERATE,
    entityType: 'PurchaseOrder',
    entityId: po._id,
    after: { poNumber, totalCost: request.totalCost },
    sourceIp,
  });

  await postApprovedPaymentToCBS({ po, request, actor, sourceIp });
  return po;
}

export async function postApprovedPaymentToCBS({ po, request, actor, sourceIp }) {
  // Vendor bank account ref needed for verification.
  await po.populate('vendor');
  const result = await postPaymentToCBS({
    vendorName: po.vendorName,
    bankAccountRef: po.vendor?.bankAccountRef,
    amount: po.totalCost,
    reference: po.referenceNumber,
  });

  po.cbsAttempts = result.attempts;
  if (result.success) {
    po.cbsStatus = 'POSTED';
    po.cbsReference = result.cbsReference;
    po.cbsPostedAt = new Date();
    request.timeline.push({
      stage: 'CBS',
      action: AUDIT_ACTIONS.CBS_POST,
      fromStatus: request.status,
      toStatus: request.status,
      comment: `Payment posted to CBS (${result.cbsReference})`,
      at: new Date(),
    });
    await request.save();
    await recordAudit({
      actor,
      action: AUDIT_ACTIONS.CBS_POST,
      entityType: 'PurchaseOrder',
      entityId: po._id,
      after: { cbsReference: result.cbsReference, attempts: result.attempts },
      cbsReference: result.cbsReference,
      sourceIp,
    });
  } else {
    po.cbsStatus = 'FAILED';
    po.cbsLastError = result.error;
    // Alert administrators (NFR-09).
    notify({
      to: 'system-admin',
      channel: 'EMAIL',
      subject: `CBS posting FAILED for ${po.poNumber}`,
      message: `Payment posting failed after ${result.attempts} attempts: ${result.error}`,
    });
    await recordAudit({
      actor,
      action: AUDIT_ACTIONS.CBS_POST_FAILED,
      entityType: 'PurchaseOrder',
      entityId: po._id,
      after: { attempts: result.attempts, error: result.error },
      sourceIp,
    });
  }
  await po.save();
  return po;
}

/* ------------------------------ notifications ----------------------------- */

async function notifyStageApprovers(request, chainStages) {
  const role = chainStages[request.currentStageIndex];
  const approvers = await User.find({ role, isActive: true }).select('email fullName');
  approvers.forEach((a) =>
    notify({
      to: a.email,
      channel: 'EMAIL',
      subject: `Purchase Request ${request.referenceNumber} awaiting your approval`,
      message: `${request.referenceNumber} (${request.totalCost}) is pending your decision.`,
    })
  );
}

async function notifyInitiator(request, decision, comment) {
  await request.populate('initiatedBy', 'email fullName');
  const initiator = request.initiatedBy;
  if (!initiator?.email) return;
  notify({
    to: initiator.email,
    channel: 'EMAIL',
    subject: `Purchase Request ${request.referenceNumber} update: ${request.status}`,
    message: `Decision: ${decision}${comment ? ` — ${comment}` : ''}. Current status: ${request.status}.`,
  });
}

export default {
  statusForStageIndex,
  isFinalStage,
  assertSegregationOfDuties,
  canActOnStage,
  computeNextState,
  submitRequest,
  decide,
  finalizeApprovedRequest,
  getChainStages,
};
