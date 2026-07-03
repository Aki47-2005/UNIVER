import { computeLineExtendedCost, computePurchaseCost } from '../services/costEngine.js';

describe('Cost Computation Engine (FR-07, FR-08)', () => {
  describe('computeLineExtendedCost', () => {
    it('multiplies quantity by unit price', () => {
      expect(computeLineExtendedCost({ quantity: 3, unitPrice: 10 })).toBe(30);
    });

    it('rounds to 2 decimal places (currency safe)', () => {
      expect(computeLineExtendedCost({ quantity: 3, unitPrice: 0.1 })).toBe(0.3);
      expect(computeLineExtendedCost({ quantity: 2, unitPrice: 2.335 })).toBe(4.67);
    });

    it('handles zero quantity', () => {
      expect(computeLineExtendedCost({ quantity: 0, unitPrice: 99.99 })).toBe(0);
    });

    it('coerces numeric strings', () => {
      expect(computeLineExtendedCost({ quantity: '4', unitPrice: '2.5' })).toBe(10);
    });

    it('throws for negative values', () => {
      expect(() => computeLineExtendedCost({ quantity: -1, unitPrice: 5 })).toThrow(/negative/);
    });

    it('throws for non-numeric values', () => {
      expect(() => computeLineExtendedCost({ quantity: 'abc', unitPrice: 5 })).toThrow(/numeric/);
    });

    it('throws when item missing', () => {
      expect(() => computeLineExtendedCost(null)).toThrow(/required/);
    });
  });

  describe('computePurchaseCost', () => {
    it('computes per-line and cumulative total', () => {
      const { items, totalCost } = computePurchaseCost([
        { description: 'A', quantity: 2, unitPrice: 50 },
        { description: 'B', quantity: 3, unitPrice: 10 },
      ]);
      expect(items[0].extendedCost).toBe(100);
      expect(items[1].extendedCost).toBe(30);
      expect(totalCost).toBe(130);
    });

    it('preserves line item description fields', () => {
      const { items } = computePurchaseCost([{ description: 'Laptop', quantity: 1, unitPrice: 1200 }]);
      expect(items[0].description).toBe('Laptop');
    });

    it('handles many line items with decimals accurately', () => {
      const lines = Array.from({ length: 10 }, () => ({ quantity: 1, unitPrice: 0.1 }));
      const { totalCost } = computePurchaseCost(lines);
      expect(totalCost).toBe(1);
    });

    it('throws for empty list', () => {
      expect(() => computePurchaseCost([])).toThrow(/at least one/i);
    });

    it('throws for non-array', () => {
      expect(() => computePurchaseCost('nope')).toThrow(/at least one/i);
    });
  });
});
