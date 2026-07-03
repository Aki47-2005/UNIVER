import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { Vendor } from '../models/Vendor.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { computePurchaseCost } from '../services/costEngine.js';
import { submitRequest } from '../services/workflowService.js';
import { recordAudit } from '../services/auditService.js';
import {
  AUDIT_ACTIONS,
  PR_STATUS,
  ROLES,
  ROLE_TO_PENDING_STATUS,
} from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// POST /api/purchase-requests/cost-preview  (FR-07/FR-08, NFR-02)
export const costPreview = asyncHandler(async (req, res) => {
  const { lineItems } = req.body;
  const { items, totalCost } = computePurchaseCost(lineItems);
  res.json({ lineItems: items, totalCost });
});

async function resolveVendor(body, userId) {
  if (body.vendor) {
    const vendor = await Vendor.findById(body.vendor);
    if (!vendor) throw Object.assign(new Error('Vendor not found'), { status: 400 });
    return vendor;
  }
  // Inline vendor registration (FR-05)
  if (body.newVendor?.name) {
    return Vendor.create({ ...body.newVendor, createdBy: userId });
  }
  throw Object.assign(new Error('A vendor is required'), { status: 400 });
}

// POST /api/purchase-requests  (create draft) - FR-05/FR-06
export const createRequest = asyncHandler(async (req, res) => {
  const { department, justification, lineItems } = req.body;
  const vendor = await resolveVendor(req.body, req.user._id);
  const { items, totalCost } = computePurchaseCost(lineItems);

  const pr = await PurchaseRequest.create({
    vendor: vendor._id,
    vendorName: vendor.name,
    department,
    justification,
    lineItems: items,
    totalCost,
    status: PR_STATUS.DRAFT,
    initiatedBy: req.user._id,
  });

  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.PR_CREATE,
    entityType: 'PurchaseRequest',
    entityId: pr._id,
    after: { totalCost, status: pr.status },
    sourceIp: req.ip,
  });
  res.status(201).json({ purchaseRequest: pr });
});

// PATCH /api/purchase-requests/:id  (edit draft or returned request)
export const updateRequest = asyncHandler(async (req, res) => {
  const pr = await PurchaseRequest.findById(req.params.id);
  if (!pr) return res.status(404).json({ error: 'Purchase request not found' });
  if (String(pr.initiatedBy) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the initiator can edit this request' });
  }
  if (![PR_STATUS.DRAFT, PR_STATUS.RETURNED].includes(pr.status)) {
    return res.status(400).json({ error: `Cannot edit a request in status ${pr.status}` });
  }

  if (req.body.department !== undefined) pr.department = req.body.department;
  if (req.body.justification !== undefined) pr.justification = req.body.justification;
  if (req.body.vendor) {
    const vendor = await Vendor.findById(req.body.vendor);
    if (!vendor) return res.status(400).json({ error: 'Vendor not found' });
    pr.vendor = vendor._id;
    pr.vendorName = vendor.name;
  }
  if (req.body.lineItems) {
    const { items, totalCost } = computePurchaseCost(req.body.lineItems);
    pr.lineItems = items;
    pr.totalCost = totalCost;
  }
  await pr.save();
  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.PR_UPDATE,
    entityType: 'PurchaseRequest',
    entityId: pr._id,
    after: { totalCost: pr.totalCost },
    sourceIp: req.ip,
  });
  res.json({ purchaseRequest: pr });
});

// POST /api/purchase-requests/:id/submit  (FR-11)
export const submit = asyncHandler(async (req, res) => {
  const pr = await PurchaseRequest.findById(req.params.id);
  if (!pr) return res.status(404).json({ error: 'Purchase request not found' });
  if (String(pr.initiatedBy) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Only the initiator can submit this request' });
  }
  await submitRequest({ request: pr, actor: req.user, sourceIp: req.ip });
  res.json({ purchaseRequest: pr });
});

// GET /api/purchase-requests  (role-scoped listing)
export const listRequests = asyncHandler(async (req, res) => {
  const { role, _id } = req.user;
  let filter = {};

  if (role === ROLES.PROCUREMENT_OFFICER) {
    filter = { initiatedBy: _id };
  } else if (ROLE_TO_PENDING_STATUS[role]) {
    // Approver: their pending queue plus requests they've already acted on.
    if (req.query.scope === 'queue') {
      filter = { status: ROLE_TO_PENDING_STATUS[role] };
    } else {
      filter = {
        $or: [{ status: ROLE_TO_PENDING_STATUS[role] }, { 'timeline.actor': _id }],
      };
    }
  }
  // Admin / Finance-Audit see everything (filter stays {}).

  if (req.query.status) filter.status = req.query.status;

  const requests = await PurchaseRequest.find(filter)
    .sort({ updatedAt: -1 })
    .populate('vendor', 'name')
    .populate('initiatedBy', 'fullName');
  res.json({ purchaseRequests: requests });
});

// GET /api/purchase-requests/:id
export const getRequest = asyncHandler(async (req, res) => {
  const pr = await PurchaseRequest.findById(req.params.id)
    .populate('vendor')
    .populate('initiatedBy', 'fullName role email')
    .populate('timeline.actor', 'fullName role');
  if (!pr) return res.status(404).json({ error: 'Purchase request not found' });

  const po = await PurchaseOrder.findOne({ purchaseRequest: pr._id });
  res.json({ purchaseRequest: pr, purchaseOrder: po });
});
