import { ApprovalChainConfig } from '../models/ApprovalChainConfig.js';
import { recordAudit } from '../services/auditService.js';
import { AUDIT_ACTIONS, ROLE_TO_PENDING_STATUS } from '../config/constants.js';
import { asyncHandler } from '../middleware/error.js';

// GET /api/chain-config  (FR-24)
export const getChainConfig = asyncHandler(async (req, res) => {
  const cfg = await ApprovalChainConfig.getActive();
  res.json({ config: cfg });
});

// PUT /api/chain-config  { stages: [role, ...] }  (FR-24)
export const updateChainConfig = asyncHandler(async (req, res) => {
  const { stages } = req.body;
  if (!Array.isArray(stages) || stages.length === 0) {
    return res.status(400).json({ error: 'stages must be a non-empty array of approver roles' });
  }
  const invalid = stages.filter((s) => !ROLE_TO_PENDING_STATUS[s]);
  if (invalid.length) {
    return res.status(400).json({ error: `Invalid approver role(s): ${invalid.join(', ')}` });
  }

  const cfg = await ApprovalChainConfig.getActive();
  const before = [...cfg.stages];
  cfg.stages = stages;
  cfg.updatedBy = req.user._id;
  await cfg.save();

  await recordAudit({
    actor: req.user,
    action: AUDIT_ACTIONS.CHAIN_CONFIG_UPDATE,
    entityType: 'ApprovalChainConfig',
    entityId: cfg._id,
    before: { stages: before },
    after: { stages: cfg.stages },
    sourceIp: req.ip,
  });
  res.json({ config: cfg });
});
