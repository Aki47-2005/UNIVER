import { PurchaseRequest } from '../models/PurchaseRequest.js';
import { decide } from '../services/workflowService.js';
import { verifyToken } from '../services/mfaService.js';
import { User } from '../models/User.js';
import { APPROVAL_DECISION } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// POST /api/purchase-requests/:id/decision  { decision, comment, otp }
// FR-14/FR-15, NFR-05 (step-up MFA re-verification before finalizing).
export const decideRequest = asyncHandler(async (req, res) => {
  const { decision, comment, otp } = req.body;
  if (!Object.values(APPROVAL_DECISION).includes(decision)) {
    return res.status(400).json({ error: 'Invalid decision' });
  }

  // Step-up MFA re-verification for approvers (NFR-05).
  const approver = await User.findById(req.user._id).select('+mfaSecret');
  if (approver.mfaEnabled) {
    if (!otp) return res.status(206).json({ mfaRequired: true, message: 'MFA re-verification required' });
    if (!verifyToken(otp, approver.mfaSecret)) {
      return res.status(401).json({ error: 'Invalid MFA code' });
    }
  }

  const pr = await PurchaseRequest.findById(req.params.id).populate('initiatedBy', 'fullName email');
  if (!pr) return res.status(404).json({ error: 'Purchase request not found' });

  await decide({ request: pr, actor: req.user, decision, comment, sourceIp: req.ip });
  res.json({ purchaseRequest: pr });
});
