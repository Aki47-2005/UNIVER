import { Router } from 'express';
import { getChainConfig, updateChainConfig } from '../controllers/chainController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

router.get('/', getChainConfig);
router.put('/', requireRole(ROLES.SYSTEM_ADMIN), updateChainConfig);

export default router;
