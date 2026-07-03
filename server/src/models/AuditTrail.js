import mongoose from 'mongoose';
import { AUDIT_ACTIONS } from '../config/constants.js';

// Immutable, append-only audit log (NFR-11, NFR-12).
// Update and delete operations are blocked at the model level below.
const auditTrailSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    actorRole: String,
    action: { type: String, enum: Object.values(AUDIT_ACTIONS), required: true },
    entityType: String, // e.g. 'PurchaseRequest', 'User', 'Vendor'
    entityId: String,
    before: { type: mongoose.Schema.Types.Mixed },
    after: { type: mongoose.Schema.Types.Mixed },
    sourceIp: String,
    // seconds-precise timestamp (NFR-11)
    at: { type: Date, default: Date.now },
    cbsReference: String,
  },
  { timestamps: false }
);

auditTrailSchema.index({ at: -1 });
auditTrailSchema.index({ actor: 1 });
auditTrailSchema.index({ action: 1 });

// Enforce immutability: reject any attempt to update or delete audit records.
function blockMutation(next) {
  next(new Error('Audit trail records are immutable and cannot be modified or deleted.'));
}
['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete', 'findOneAndReplace', 'replaceOne'].forEach(
  (op) => auditTrailSchema.pre(op, blockMutation)
);
auditTrailSchema.pre('save', function preventEdit(next) {
  if (!this.isNew) return next(new Error('Audit trail records are immutable.'));
  return next();
});

export const AuditTrail = mongoose.model('AuditTrail', auditTrailSchema);
export default AuditTrail;
