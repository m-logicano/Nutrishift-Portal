import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { consumeTrial, isTrialEligible } from '../trial';

describe('subscription trial formatting & fail-loud eligibility', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('consumeTrial writes custom_trial_redeemed_at in MariaDB YYYY-MM-DD HH:mm:ss format without T or Z', async () => {
    let capturedPayload: Record<string, unknown> | undefined;
    vi.spyOn(erpnext, 'put').mockImplementation(async (_endpoint, _schema, payload) => {
      capturedPayload = payload as Record<string, unknown>;
      return { name: 'PAT-2026-00003', custom_trial_redeemed_at: '2026-11-12 04:00:00' } as never;
    });

    await consumeTrial('PAT-2026-00003');

    const stamped = capturedPayload?.custom_trial_redeemed_at;
    expect(typeof stamped).toBe('string');
    expect(stamped).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(String(stamped)).not.toContain('T');
    expect(String(stamped)).not.toContain('Z');
  });

  it('isTrialEligible returns true when never redeemed on free tier, false on 404, and throws on HTTP 500', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValueOnce({
      name: 'PAT-2026-00003',
      custom_trial_redeemed_at: null,
      custom_subscription_tier: 'free',
    } as never);
    await expect(isTrialEligible('PAT-2026-00003')).resolves.toBe(true);

    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(404, '/api/resource/Patient/PAT-MISSING', 'Not Found')
    );
    await expect(isTrialEligible('PAT-MISSING')).resolves.toBe(false);

    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/Patient/PAT-2026-00003', 'Server Error')
    );
    await expect(isTrialEligible('PAT-2026-00003')).rejects.toThrow(ERPNextApiError);
  });
});
