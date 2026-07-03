import mongoose from 'mongoose';

const vendorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    // Registration / tax identification number (FR-04)
    taxId: { type: String, trim: true },
    // Account reference used by the Core Banking System posting (FR-21)
    bankAccountRef: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

vendorSchema.index({ name: 1 });

export const Vendor = mongoose.model('Vendor', vendorSchema);
export default Vendor;
