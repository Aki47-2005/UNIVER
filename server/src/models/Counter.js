import mongoose from 'mongoose';

// Atomic sequence generator used for reference numbers (FR-10).
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g. "PR-2026"
  seq: { type: Number, default: 0 },
});

counterSchema.statics.next = async function next(key) {
  const doc = await this.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
};

export const Counter = mongoose.model('Counter', counterSchema);
export default Counter;
