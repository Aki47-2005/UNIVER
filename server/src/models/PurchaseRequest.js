import mongoose from 'mongoose';
import { PR_STATUS } from '../config/constants.js';

const lineItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    // Extended cost = quantity * unitPrice (FR-07), persisted by cost engine
    extendedCost: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: true }
);

const attachmentSchema = new mongoose.Schema(
  {
    originalName: String,
    storedName: String,
    mimeType: String,
    size: Number,
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

// A single decision entry forming the timeline / approval history (FR-18)
const timelineSchema = new mongoose.Schema(
  {
    stage: String, // role that acted or system
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    action: String, // SUBMIT / APPROVE / REJECT / RETURN / CBS_POST etc.
    fromStatus: String,
    toStatus: String,
    comment: String,
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const purchaseRequestSchema = new mongoose.Schema(
  {
    referenceNumber: { type: String, unique: true, sparse: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    vendorName: { type: String },
    department: { type: String, trim: true },
    justification: { type: String, trim: true },
    lineItems: {
      type: [lineItemSchema],
      validate: [(v) => v.length > 0, 'At least one line item is required'],
    },
    totalCost: { type: Number, required: true, min: 0, default: 0 },
    status: { type: String, enum: Object.values(PR_STATUS), default: PR_STATUS.DRAFT },
    // Index into the configured approval chain (0 = ED, 1 = CFO, 2 = MD)
    currentStageIndex: { type: Number, default: -1 },
    attachments: [attachmentSchema],
    timeline: [timelineSchema],
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submittedAt: { type: Date },
    fullyApprovedAt: { type: Date },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

purchaseRequestSchema.index({ status: 1 });
purchaseRequestSchema.index({ initiatedBy: 1 });

export const PurchaseRequest = mongoose.model('PurchaseRequest', purchaseRequestSchema);
export default PurchaseRequest;
