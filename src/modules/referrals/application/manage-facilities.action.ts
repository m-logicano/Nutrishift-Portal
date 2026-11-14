'use server';

import { requireStaff } from '@/lib/auth/guards';
import type { FacilityRecord } from '../domain/referral.types';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';

export async function getFacilitiesDirectoryAction(filters?: {
  type?: string;
  scope?: string;
  isActive?: boolean;
}): Promise<{
  success: boolean;
  facilities?: FacilityRecord[];
  error?: string;
}> {
  try {
    await requireStaff();
    const facilities = await referralCacheRepo.list(filters);
    return { success: true, facilities };
  } catch (err) {
    console.error('[getFacilitiesDirectoryAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل جلب دليل المراكز الطبية',
    };
  }
}
