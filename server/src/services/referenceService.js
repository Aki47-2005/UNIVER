import { Counter } from '../models/Counter.js';

// Generate a unique, sequential reference number NAV-PO-YYYY-NNNNN (FR-10).
export async function nextReferenceNumber(date = new Date()) {
  const year = date.getFullYear();
  const seq = await Counter.next(`PR-${year}`);
  return `NAV-PO-${year}-${String(seq).padStart(5, '0')}`;
}

// Generate a unique Purchase Order number PO-YYYY-NNNNN (FR-20).
export async function nextPoNumber(date = new Date()) {
  const year = date.getFullYear();
  const seq = await Counter.next(`PO-${year}`);
  return `PO-${year}-${String(seq).padStart(5, '0')}`;
}

export default { nextReferenceNumber, nextPoNumber };
