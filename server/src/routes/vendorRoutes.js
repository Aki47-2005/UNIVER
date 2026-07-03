import { Router } from 'express';
import { body } from 'express-validator';
import { listVendors, getVendor, createVendor, updateVendor } from '../controllers/vendorController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { handleValidation } from '../middleware/error.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

router.get('/', listVendors);
router.get('/:id', getVendor);

router.post(
  '/',
  requireRole(ROLES.SYSTEM_ADMIN, ROLES.PROCUREMENT_OFFICER),
  body('name').notEmpty(),
  handleValidation,
  createVendor
);

router.patch('/:id', requireRole(ROLES.SYSTEM_ADMIN, ROLES.PROCUREMENT_OFFICER), updateVendor);

export default router;
