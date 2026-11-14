'use server';

import { requireStaff } from '@/lib/auth/guards';
import type { ReferralMetricsSummary } from '../domain/referral.repository';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';

export async function getReferralMetricsAction(): Promise<{
  success: boolean;
  metrics?: ReferralMetricsSummary;
  error?: string;
}> {
  try {
    await requireStaff();
    const metrics = await referralCacheRepo.getMetrics();
    return { success: true, metrics };
  } catch (err) {
    console.error('[getReferralMetricsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل جلب مؤشرات أداء الإحالات',
    };
  }
}
