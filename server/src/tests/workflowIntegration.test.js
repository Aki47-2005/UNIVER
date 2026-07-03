import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Vendor } from '../models/Vendor.js';
import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { ApprovalChainConfig } from '../models/ApprovalChainConfig.js';
import { submitRequest, decide } from '../services/workflowService.js';
import { computePurchaseCost } from '../services/costEngine.js';
import { ROLES, PR_STATUS, APPROVAL_DECISION } from '../config/constants.js';

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri());
});

afterAll(async () => {
  await disconnectDB();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((c) => c.deleteMany({}))
  );
  await ApprovalChainConfig.create({ key: 'default' });
});

async function makeUser(role, username) {
  const u = new User({
    employeeId: `EMP-${username}`,
    username,
    fullName: `${username} name`,
    email: `${username}@bank.test`,
    role,
  });
  await u.setPassword('Password@123');
  await u.save();
  return u;
}

async function makePR(initiator, vendor, lineItems) {
  const { items, totalCost } = computePurchaseCost(lineItems);
  return PurchaseRequest.create({
    vendor: vendor._id,
    vendorName: vendor.name,
    department: 'IT',
    lineItems: items,
    totalCost,
    status: PR_STATUS.DRAFT,
    initiatedBy: initiator._id,
  });
}

describe('End-to-end approval workflow', () => {
  it('routes a request ED -> CFO -> MD, generates a PO and posts to CBS', async () => {
    const po_officer = await makeUser(ROLES.PROCUREMENT_OFFICER, 'po');
    const ed = await makeUser(ROLES.EXECUTIVE_DIRECTOR, 'ed');
    const cfo = await makeUser(ROLES.CHIEF_FINANCE_OFFICER, 'cfo');
    const md = await makeUser(ROLES.MANAGING_DIRECTOR, 'md');
    const vendor = await Vendor.create({ name: 'Acme', bankAccountRef: 'ACCT-1' });

    let pr = await makePR(po_officer, vendor, [{ description: 'Laptop', quantity: 2, unitPrice: 1500 }]);

    await submitRequest({ request: pr, actor: po_officer });
    expect(pr.status).toBe(PR_STATUS.PENDING_ED);
    expect(pr.referenceNumber).toMatch(/^NAV-PO-\d{4}-\d{5}$/);
    expect(pr.totalCost).toBe(3000);

    await decide({ request: pr, actor: ed, decision: APPROVAL_DECISION.APPROVE });
    expect(pr.status).toBe(PR_STATUS.PENDING_CFO);

    await decide({ request: pr, actor: cfo, decision: APPROVAL_DECISION.APPROVE });
    expect(pr.status).toBe(PR_STATUS.PENDING_MD);

    await decide({ request: pr, actor: md, decision: APPROVAL_DECISION.APPROVE });
    expect(pr.status).toBe(PR_STATUS.FULLY_APPROVED);
    expect(pr.fullyApprovedAt).toBeTruthy();

    const po = await PurchaseOrder.findOne({ purchaseRequest: pr._id });
    expect(po).toBeTruthy();
    expect(po.poNumber).toMatch(/^PO-\d{4}-\d{5}$/);
    expect(po.cbsStatus).toBe('POSTED');
    expect(po.cbsReference).toMatch(/^CBS-/);
    expect(po.totalCost).toBe(3000);
  });

  it('enforces segregation of duties (NFR-06): initiator cannot approve', async () => {
    // A user who is both PO-like initiator and holds ED role would still be blocked.
    const ed = await makeUser(ROLES.EXECUTIVE_DIRECTOR, 'ed');
    const vendor = await Vendor.create({ name: 'Acme', bankAccountRef: 'ACCT-1' });
    let pr = await makePR(ed, vendor, [{ description: 'Chair', quantity: 1, unitPrice: 100 }]);
    await submitRequest({ request: pr, actor: ed });

    await expect(
      decide({ request: pr, actor: ed, decision: APPROVAL_DECISION.APPROVE })
    ).rejects.toThrow(/Segregation/);
  });

  it('halts the chain permanently on rejection (FR-15)', async () => {
    const po_officer = await makeUser(ROLES.PROCUREMENT_OFFICER, 'po');
    const ed = await makeUser(ROLES.EXECUTIVE_DIRECTOR, 'ed');
    const vendor = await Vendor.create({ name: 'Acme', bankAccountRef: 'ACCT-1' });
    let pr = await makePR(po_officer, vendor, [{ description: 'Pen', quantity: 10, unitPrice: 1 }]);
    await submitRequest({ request: pr, actor: po_officer });

    await decide({ request: pr, actor: ed, decision: APPROVAL_DECISION.REJECT, comment: 'Not budgeted' });
    expect(pr.status).toBe(PR_STATUS.REJECTED);
    expect(pr.rejectionReason).toBe('Not budgeted');

    // No PO should be generated for a rejected request.
    const po = await PurchaseOrder.findOne({ purchaseRequest: pr._id });
    expect(po).toBeNull();
  });

  it('requires a comment when rejecting', async () => {
    const po_officer = await makeUser(ROLES.PROCUREMENT_OFFICER, 'po');
    const ed = await makeUser(ROLES.EXECUTIVE_DIRECTOR, 'ed');
    const vendor = await Vendor.create({ name: 'Acme', bankAccountRef: 'ACCT-1' });
    let pr = await makePR(po_officer, vendor, [{ description: 'Pen', quantity: 1, unitPrice: 1 }]);
    await submitRequest({ request: pr, actor: po_officer });

    await expect(
      decide({ request: pr, actor: ed, decision: APPROVAL_DECISION.REJECT })
    ).rejects.toThrow(/comment is mandatory/);
  });

  it('flags CBS posting as FAILED when the vendor account is unverifiable (NFR-09)', async () => {
    const po_officer = await makeUser(ROLES.PROCUREMENT_OFFICER, 'po');
    const ed = await makeUser(ROLES.EXECUTIVE_DIRECTOR, 'ed');
    const cfo = await makeUser(ROLES.CHIEF_FINANCE_OFFICER, 'cfo');
    const md = await makeUser(ROLES.MANAGING_DIRECTOR, 'md');
    const vendor = await Vendor.create({ name: 'NoAccount Vendor' }); // no bankAccountRef

    let pr = await makePR(po_officer, vendor, [{ description: 'Desk', quantity: 1, unitPrice: 500 }]);
    await submitRequest({ request: pr, actor: po_officer });
    await decide({ request: pr, actor: ed, decision: APPROVAL_DECISION.APPROVE });
    await decide({ request: pr, actor: cfo, decision: APPROVAL_DECISION.APPROVE });
    await decide({ request: pr, actor: md, decision: APPROVAL_DECISION.APPROVE });

    const po = await PurchaseOrder.findOne({ purchaseRequest: pr._id });
    expect(po.cbsStatus).toBe('FAILED');
    expect(po.cbsAttempts).toBeGreaterThanOrEqual(1);
  });

  it('supports delegated approval authority (FR-16)', async () => {
    const po_officer = await makeUser(ROLES.PROCUREMENT_OFFICER, 'po');
    const ed = await makeUser(ROLES.EXECUTIVE_DIRECTOR, 'ed');
    const delegate = await makeUser(ROLES.FINANCE_AUDIT, 'deleg');
    // ED delegates to the delegate user.
    ed.delegateTo = delegate._id;
    ed.delegationActive = true;
    await ed.save();

    const vendor = await Vendor.create({ name: 'Acme', bankAccountRef: 'ACCT-1' });
    let pr = await makePR(po_officer, vendor, [{ description: 'Monitor', quantity: 1, unitPrice: 200 }]);
    await submitRequest({ request: pr, actor: po_officer });

    await decide({ request: pr, actor: delegate, decision: APPROVAL_DECISION.APPROVE });
    expect(pr.status).toBe(PR_STATUS.PENDING_CFO);
    const acted = pr.timeline.find((t) => t.actorName && t.actorName.includes('delegate'));
    expect(acted).toBeTruthy();
  });
});
