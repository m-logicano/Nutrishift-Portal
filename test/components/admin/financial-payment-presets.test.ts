import { describe, it, expect } from 'vitest';
import { PAYMENT_PRESET_OPTIONS, type PaymentPresetOption } from '@/components/admin/FinancialPaymentControl';

describe('Financial Payment Presets (T002)', () => {
  it('should correctly calculate presets for 300 EGP', () => {
    const netAmount = 300;
    const presets = PAYMENT_PRESET_OPTIONS.map((opt: PaymentPresetOption) => ({
      id: opt.id,
      amount: opt.calculateAmount(netAmount),
    }));

    expect(presets).toEqual([
      { id: 'full', amount: 300 },
      { id: 'p75', amount: 225 },
      { id: 'p50', amount: 150 },
      { id: 'p25', amount: 75 },
      { id: 'zero', amount: 0 },
    ]);
  });

  it('should correctly round fractions for uneven net amount (e.g., 333 EGP)', () => {
    const netAmount = 333;
    const presets = PAYMENT_PRESET_OPTIONS.map((opt: PaymentPresetOption) => ({
      id: opt.id,
      amount: opt.calculateAmount(netAmount),
    }));

    expect(presets).toEqual([
      { id: 'full', amount: 333 },
      { id: 'p75', amount: 250 }, // 333 * 0.75 = 249.75 -> 250
      { id: 'p50', amount: 167 }, // 333 / 2 = 166.5 -> 167
      { id: 'p25', amount: 83 },  // 333 * 0.25 = 83.25 -> 83
      { id: 'zero', amount: 0 },
    ]);
  });

  it('should handle zero net amount cleanly without crashing or negative values', () => {
    const netAmount = 0;
    const presets = PAYMENT_PRESET_OPTIONS.map((opt: PaymentPresetOption) => ({
      id: opt.id,
      amount: opt.calculateAmount(netAmount),
    }));

    expect(presets).toEqual([
      { id: 'full', amount: 0 },
      { id: 'p75', amount: 0 },
      { id: 'p50', amount: 0 },
      { id: 'p25', amount: 0 },
      { id: 'zero', amount: 0 },
    ]);
  });

  it('preserves order from full down to zero for quick keyboard/click ergonomics', () => {
    const ids = PAYMENT_PRESET_OPTIONS.map((p: PaymentPresetOption) => p.id);
    expect(ids).toEqual(['full', 'p75', 'p50', 'p25', 'zero']);
  });
});
