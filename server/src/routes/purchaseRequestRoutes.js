import { Router } from 'express';
import { body } from 'express-validator';
import {
  costPreview,
  createRequest,
  updateRequest,
  submit,
  listRequests,
  getRequest,
} from '../controllers/purchaseRequestController.js';
import { decideRequest } from '../controllers/approvalController.js';
import { addAttachment, downloadAttachment } from '../controllers/attachmentController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { handleValidation } from '../middleware/error.js';
import { uploadAttachment } from '../middleware/upload.js';
import { ROLES, APPROVAL_SEQUENCE } from '../config/constants.js';

const router = Router();
router.use(requireAuth);

// Cost preview is available to any authenticated user (used live in the form).
router.post('/cost-preview', body('lineItems').isArray({ min: 1 }), handleValidation, costPreview);

router.get('/', listRequests);
router.get('/:id', getRequest);

router.post(
  '/',
  requireRole(ROLES.PROCUREMENT_OFFICER),
  body('lineItems').isArray({ min: 1 }),
  handleValidation,
  createRequest
);
router.patch('/:id', requireRole(ROLES.PROCUREMENT_OFFICER), updateRequest);
router.post('/:id/submit', requireRole(ROLES.PROCUREMENT_OFFICER), submit);

router.post(
  '/:id/attachments',
  requireRole(ROLES.PROCUREMENT_OFFICER),
  uploadAttachment.single('file'),
  addAttachment
);
router.get('/:id/attachments/:attId', downloadAttachment);

// Approval decision — restricted to the three approver roles (workflow service
// enforces the correct stage + segregation of duties).
router.post('/:id/decision', requireRole(...APPROVAL_SEQUENCE), decideRequest);

export default router;
