'use server';

import { revalidateTag } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import { REFERRAL_CACHE_TAGS } from '@/config/referrals';
import { FacilityRecordSchema, type FacilityRecord } from '../domain/referral.types';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';

export async function saveContractedFacilityAction(input: FacilityRecord): Promise<{
  success: boolean;
  facility?: FacilityRecord;
  error?: string;
}> {
  try {
    await requireStaff();

    const parsed = FacilityRecordSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'بيانات المنشأة غير صالحة' };
    }

    const saved = await referralCacheRepo.saveFacility(parsed.data);
    try {
      revalidateTag(REFERRAL_CACHE_TAGS.all, { expire: 0 });
      revalidateTag(REFERRAL_CACHE_TAGS.directory, { expire: 0 });
    } catch {
      // Invalidation warning
    }

    return { success: true, facility: saved };
  } catch (err) {
    console.error('[saveContractedFacilityAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ المنشأة بالدليل',
    };
  }
}
