import { Router } from 'express';
import { body } from 'express-validator';
import { listUsers, createUser, updateUser, setDelegation } from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { handleValidation } from '../middleware/error.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

router.get('/', requireRole(ROLES.SYSTEM_ADMIN, ROLES.FINANCE_AUDIT), listUsers);

router.post(
  '/',
  requireRole(ROLES.SYSTEM_ADMIN),
  body('employeeId').notEmpty(),
  body('username').notEmpty(),
  body('fullName').notEmpty(),
  body('email').isEmail(),
  body('role').isIn(Object.values(ROLES)),
  body('password').isLength({ min: 8 }),
  handleValidation,
  createUser
);

router.patch('/:id', requireRole(ROLES.SYSTEM_ADMIN), updateUser);
router.put('/:id/delegation', requireRole(ROLES.SYSTEM_ADMIN), setDelegation);

export default router;
