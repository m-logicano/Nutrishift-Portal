import { describe, it, expect } from 'vitest';
import { computeProration } from '../src/modules/subscriptions/proration';

describe('Subscription Proration Calculator', () => {
  it('should calculate remaining days credit and amount due correctly on mid-cycle upgrade', () => {
    // 30 day cycle, upgrade on day 15 (halfway)
    const result = computeProration({
      currentPlanPriceEGP: 1000,
      currentPlanPriceUSD: 30,
      newPlanPriceEGP: 2000,
      newPlanPriceUSD: 60,
      cycleStartDate: '2026-11-01',
      cycleEndDate: '2026-12-01',
      upgradeDate: '2026-11-16', // 15 days in, 15 days left
    });

    expect(result.totalCycleDays).toBe(30);
    expect(result.remainingDays).toBe(15);
    expect(result.unusedValueEGP).toBe(500); // 1000 / 30 * 15 = 500
    expect(result.amountDueEGP).toBe(1500);  // 2000 - 500 = 1500
    expect(result.unusedValueUSD).toBe(15);
    expect(result.amountDueUSD).toBe(45);   // 60 - 15 = 45
    expect(result.isUpgrade).toBe(true);
  });

  it('should return 0 amount due if unused value exceeds new plan price (downgrade or credit carryover)', () => {
    const result = computeProration({
      currentPlanPriceEGP: 3000,
      currentPlanPriceUSD: 90,
      newPlanPriceEGP: 1000,
      newPlanPriceUSD: 30,
      cycleStartDate: '2026-11-01',
      cycleEndDate: '2026-12-01',
      upgradeDate: '2026-11-06', // 5 days in, 25 days left (unused = 2500)
    });

    expect(result.unusedValueEGP).toBe(2500);
    expect(result.amountDueEGP).toBe(0);
    expect(result.isUpgrade).toBe(false);
  });

  it('should throw if cycle dates are invalid', () => {
    expect(() =>
      computeProration({
        currentPlanPriceEGP: 1000,
        currentPlanPriceUSD: 30,
        newPlanPriceEGP: 2000,
        newPlanPriceUSD: 60,
        cycleStartDate: '2026-12-01',
        cycleEndDate: '2026-11-01',
      })
    ).toThrow('cycleEndDate must be after cycleStartDate');
  });
});
