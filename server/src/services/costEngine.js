// Cost Computation Engine (FR-07, FR-08, NFR-02, NFR-14).
// Pure functions with no I/O so they can be unit-tested to the required coverage
// threshold and reused by both the request-capture and validation paths.

function round2(n) {
  // Avoid floating-point drift for currency values.
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Compute the extended cost for a single line item (quantity * unitPrice).
 * @throws {Error} when quantity/unitPrice are missing, non-numeric or negative.
 */
export function computeLineExtendedCost(item) {
  if (!item || typeof item !== 'object') {
    throw new Error('Line item is required');
  }
  const quantity = Number(item.quantity);
  const unitPrice = Number(item.unitPrice);

  if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice)) {
    throw new Error('Quantity and unit price must be numeric');
  }
  if (quantity < 0 || unitPrice < 0) {
    throw new Error('Quantity and unit price must not be negative');
  }
  return round2(quantity * unitPrice);
}

/**
 * Compute extended cost per line item plus the cumulative total for a request.
 * Returns a NEW array of items (each with extendedCost) and the total cost.
 */
export function computePurchaseCost(lineItems) {
  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    throw new Error('At least one line item is required');
  }
  const items = lineItems.map((item) => ({
    ...item,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    extendedCost: computeLineExtendedCost(item),
  }));

  const totalCost = round2(items.reduce((sum, i) => sum + i.extendedCost, 0));
  return { items, totalCost };
}

export default { computeLineExtendedCost, computePurchaseCost };
