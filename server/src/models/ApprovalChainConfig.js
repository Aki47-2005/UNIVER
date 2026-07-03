import mongoose from 'mongoose';
import { APPROVAL_SEQUENCE } from '../config/constants.js';

// Admin-configurable approval chain (FR-24). A single active document holds the
// ordered list of approver roles. Defaults to ED -> CFO -> MD.
const approvalChainConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    stages: {
      type: [String],
      default: () => [...APPROVAL_SEQUENCE],
      validate: [(v) => v.length > 0, 'Approval chain must have at least one stage'],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

approvalChainConfigSchema.statics.getActive = async function getActive() {
  let cfg = await this.findOne({ key: 'default' });
  if (!cfg) cfg = await this.create({ key: 'default' });
  return cfg;
};

export const ApprovalChainConfig = mongoose.model('ApprovalChainConfig', approvalChainConfigSchema);
export default ApprovalChainConfig;
