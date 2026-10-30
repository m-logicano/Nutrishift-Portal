import { describe, it, expect } from 'vitest';
import { TierOverrideInputSchema } from '@/modules/admin/subscription-override';

describe('Admin Subscription Tier Override Schema', () => {
  it('validates a valid tier override payload', () => {
    const valid = {
      patientId: 'PAT-0001',
      newTier: 'vip',
      reason: 'سداد نقدي في العيادة بموجب إيصال رقم 5021',
      expiresAt: '2026-12-31T23:59:59.000Z',
    };

    const parsed = TierOverrideInputSchema.parse(valid);
    expect(parsed.patientId).toBe('PAT-0001');
    expect(parsed.newTier).toBe('vip');
    expect(parsed.reason).toContain('سداد نقدي');
    expect(parsed.expiresAt).toBe('2026-12-31T23:59:59.000Z');
  });

  it('rejects an invalid subscription tier', () => {
    const invalid = {
      patientId: 'PAT-0001',
      newTier: 'super-platinum-unsupported',
      reason: 'ترقية شرفية',
    };

    const result = TierOverrideInputSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('requires a reason of at least 3 characters for audit integrity', () => {
    const missingReason = {
      patientId: 'PAT-0001',
      newTier: 'starter',
      reason: '',
    };

    const result = TierOverrideInputSchema.safeParse(missingReason);
    expect(result.success).toBe(false);
  });

  it('accepts valid tiers: free, starter, vip, intensive, elite', () => {
    const validTiers = ['free', 'starter', 'vip', 'intensive', 'elite'] as const;

    for (const tier of validTiers) {
      const result = TierOverrideInputSchema.safeParse({
        patientId: 'PAT-0001',
        newTier: tier,
        reason: `تغيير إلى باقة ${tier}`,
      });
      expect(result.success).toBe(true);
    }
  });
});
