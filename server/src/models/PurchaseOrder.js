import mongoose from 'mongoose';

// Generated automatically upon final MD approval (FR-20)
const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, unique: true, required: true },
    purchaseRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseRequest', required: true },
    referenceNumber: String,
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' },
    vendorName: String,
    lineItems: [
      {
        description: String,
        quantity: Number,
        unitPrice: Number,
        extendedCost: Number,
      },
    ],
    totalCost: { type: Number, required: true },
    approvedBy: {
      ed: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      cfo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      md: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    mdApprovalAt: Date,
    // CBS posting outcome (FR-21)
    cbsStatus: { type: String, enum: ['PENDING', 'POSTED', 'FAILED'], default: 'PENDING' },
    cbsReference: String,
    cbsAttempts: { type: Number, default: 0 },
    cbsLastError: String,
    cbsPostedAt: Date,
  },
  { timestamps: true }
);

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
export default PurchaseOrder;
