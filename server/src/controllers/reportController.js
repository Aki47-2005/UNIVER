import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { AuditTrail } from '../models/AuditTrail.js';
import { PR_STATUS } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

function dateRange(query) {
  const match = {};
  if (query.from) match.$gte = new Date(query.from);
  if (query.to) match.$lte = new Date(query.to);
  return Object.keys(match).length ? match : null;
}

// GET /api/reports/spend-by-vendor  (FR-22)
export const spendByVendor = asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const match = { status: PR_STATUS.FULLY_APPROVED };
  if (range) match.fullyApprovedAt = range;

  const rows = await PurchaseRequest.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$vendorName',
        totalSpend: { $sum: '$totalCost' },
        requestCount: { $sum: 1 },
      },
    },
    { $sort: { totalSpend: -1 } },
  ]);
  res.json({ report: 'spend-by-vendor', rows });
});

// GET /api/reports/spend-by-department  (FR-22)
export const spendByDepartment = asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const match = { status: PR_STATUS.FULLY_APPROVED };
  if (range) match.fullyApprovedAt = range;

  const rows = await PurchaseRequest.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $ifNull: ['$department', 'Unspecified'] },
        totalSpend: { $sum: '$totalCost' },
        requestCount: { $sum: 1 },
      },
    },
    { $sort: { totalSpend: -1 } },
  ]);
  res.json({ report: 'spend-by-department', rows });
});

// GET /api/reports/pending-approvals  (FR-22)
export const pendingApprovals = asyncHandler(async (req, res) => {
  const rows = await PurchaseRequest.aggregate([
    {
      $match: {
        status: { $in: [PR_STATUS.PENDING_ED, PR_STATUS.PENDING_CFO, PR_STATUS.PENDING_MD] },
      },
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalValue: { $sum: '$totalCost' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  res.json({ report: 'pending-approvals', rows });
});

// GET /api/reports/turnaround  (FR-22) - average approval turnaround
export const turnaround = asyncHandler(async (req, res) => {
  const requests = await PurchaseRequest.find({
    status: PR_STATUS.FULLY_APPROVED,
    submittedAt: { $ne: null },
    fullyApprovedAt: { $ne: null },
  }).select('referenceNumber submittedAt fullyApprovedAt totalCost vendorName');

  const rows = requests.map((r) => ({
    referenceNumber: r.referenceNumber,
    vendorName: r.vendorName,
    totalCost: r.totalCost,
    submittedAt: r.submittedAt,
    fullyApprovedAt: r.fullyApprovedAt,
    turnaroundHours: Number(((r.fullyApprovedAt - r.submittedAt) / 3.6e6).toFixed(2)),
  }));
  const avg = rows.length ? rows.reduce((s, r) => s + r.turnaroundHours, 0) / rows.length : 0;
  res.json({ report: 'turnaround', averageHours: Number(avg.toFixed(2)), rows });
});

// GET /api/reports/audit  (FR-23) - filterable audit/compliance report
export const auditReport = asyncHandler(async (req, res) => {
  const filter = {};
  const range = dateRange(req.query);
  if (range) filter.at = range;
  if (req.query.action) filter.action = req.query.action;
  if (req.query.actorRole) filter.actorRole = req.query.actorRole;
  if (req.query.actor) filter.actor = req.query.actor;

  const rows = await AuditTrail.find(filter).sort({ at: -1 }).limit(1000);
  res.json({ report: 'audit', count: rows.length, rows });
});
