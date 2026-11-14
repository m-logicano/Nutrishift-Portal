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

export async function getInboundReferralsAction(filters?: ReferralQueryFilters): Promise<{
  success: boolean;
  data?: PaginatedResult<ClinicalReferral>;
  error?: string;
}> {
  try {
    await requireStaff();
    const result = await referralCacheRepo.getInbound(filters);
    return { success: true, data: result };
  } catch (err) {
    console.error('[getInboundReferralsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل جلب قائمة الإحالات الواردة',
    };
  }
}
