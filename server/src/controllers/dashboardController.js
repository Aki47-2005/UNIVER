import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import {
  ROLES,
  ROLE_TO_PENDING_STATUS,
  PR_STATUS,
} from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// GET /api/dashboard  - role-aware summary metrics
export const getDashboard = asyncHandler(async (req, res) => {
  const { role, _id } = req.user;
  const summary = {};

  if (role === ROLES.PROCUREMENT_OFFICER) {
    const mine = { initiatedBy: _id };
    summary.myTotal = await PurchaseRequest.countDocuments(mine);
    summary.myDrafts = await PurchaseRequest.countDocuments({ ...mine, status: PR_STATUS.DRAFT });
    summary.myPending = await PurchaseRequest.countDocuments({
      ...mine,
      status: { $in: [PR_STATUS.PENDING_ED, PR_STATUS.PENDING_CFO, PR_STATUS.PENDING_MD] },
    });
    summary.myApproved = await PurchaseRequest.countDocuments({ ...mine, status: PR_STATUS.FULLY_APPROVED });
    summary.myRejected = await PurchaseRequest.countDocuments({ ...mine, status: PR_STATUS.REJECTED });
  }

  if (ROLE_TO_PENDING_STATUS[role]) {
    summary.awaitingMe = await PurchaseRequest.countDocuments({ status: ROLE_TO_PENDING_STATUS[role] });
  }

  if ([ROLES.SYSTEM_ADMIN, ROLES.FINANCE_AUDIT].includes(role)) {
    summary.totalRequests = await PurchaseRequest.countDocuments();
    summary.fullyApproved = await PurchaseRequest.countDocuments({ status: PR_STATUS.FULLY_APPROVED });
    summary.pending = await PurchaseRequest.countDocuments({
      status: { $in: [PR_STATUS.PENDING_ED, PR_STATUS.PENDING_CFO, PR_STATUS.PENDING_MD] },
    });
    summary.rejected = await PurchaseRequest.countDocuments({ status: PR_STATUS.REJECTED });
    summary.purchaseOrders = await PurchaseOrder.countDocuments();
    summary.cbsFailed = await PurchaseOrder.countDocuments({ cbsStatus: 'FAILED' });
    const agg = await PurchaseRequest.aggregate([
      { $match: { status: PR_STATUS.FULLY_APPROVED } },
      { $group: { _id: null, total: { $sum: '$totalCost' } } },
    ]);
    summary.approvedSpend = agg[0]?.total || 0;
  }

  res.json({ role, summary });
});
