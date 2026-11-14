'use server';

import { requireStaff } from '@/lib/auth/guards';
import type {
  ClinicalReferral,
} from '../domain/referral.types';
import type {
  ReferralQueryFilters,
  PaginatedResult,
} from '../domain/referral.repository';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';

export async function getOutboundReferralsAction(filters?: ReferralQueryFilters): Promise<{
  success: boolean;
  data?: PaginatedResult<ClinicalReferral>;
  error?: string;
}> {
  try {
    await requireStaff();
    const result = await referralCacheRepo.getOutbound(filters);
    return { success: true, data: result };
  } catch (err) {
    console.error('[getOutboundReferralsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل جلب قائمة الإحالات الصادرة',
    };
  }
}
