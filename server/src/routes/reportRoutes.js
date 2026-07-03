import { Router } from 'express';
import {
  spendByVendor,
  spendByDepartment,
  pendingApprovals,
  turnaround,
  auditReport,
} from '../controllers/reportController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

const canViewReports = requireRole(
  ROLES.FINANCE_AUDIT,
  ROLES.SYSTEM_ADMIN,
  ROLES.MANAGING_DIRECTOR,
  ROLES.CHIEF_FINANCE_OFFICER,
  ROLES.EXECUTIVE_DIRECTOR
);

router.get('/spend-by-vendor', canViewReports, spendByVendor);
router.get('/spend-by-department', canViewReports, spendByDepartment);
router.get('/pending-approvals', canViewReports, pendingApprovals);
router.get('/turnaround', canViewReports, turnaround);
// Audit/compliance report — audit + admin only (FR-23).
router.get('/audit', requireRole(ROLES.FINANCE_AUDIT, ROLES.SYSTEM_ADMIN), auditReport);

export default router;
