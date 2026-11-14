'use server';

import { revalidateTag } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import { REFERRAL_CACHE_TAGS } from '@/config/referrals';
import {
  RejectReferralInputSchema,
  type RejectReferralInput,
  type ClinicalReferral,
} from '../domain/referral.types';
import { ReferralStatus } from '../domain/referral-enums';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';
import { referralEventDispatcher } from '../infrastructure/referral-event-dispatcher';

export async function rejectInboundReferralAction(input: RejectReferralInput): Promise<{
  success: boolean;
  referral?: ClinicalReferral;
  error?: string;
}> {
  try {
    const staff = await requireStaff();

    const parsed = RejectReferralInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'بيانات رفض الإحالة غير صالحة' };
    }

    const { referralId, rejectionReason } = parsed.data;
    const existing = await referralCacheRepo.getById(referralId);
    if (!existing) {
      return { success: false, error: 'الإحالة غير موجودة بالسجل' };
    }

    const now = new Date().toISOString();
    const updated = await referralCacheRepo.update(referralId, {
      status: ReferralStatus.REJECTED,
      response: {
        respondedAt: now,
        respondedBy: staff.name || staff.email || staff.userId,
        responseNotes: rejectionReason,
      },
    });

    await referralEventDispatcher.dispatch({
      eventType: 'REFERRAL_REJECTED',
      referral: updated,
      timestamp: now,
      actorId: staff.userId,
      extraNotes: rejectionReason,
    });

    try {
      revalidateTag(REFERRAL_CACHE_TAGS.all, { expire: 0 });
      revalidateTag(REFERRAL_CACHE_TAGS.inbound, { expire: 0 });
    } catch {
      // Invalidation warning
    }

    return { success: true, referral: updated };
  } catch (err) {
    console.error('[rejectInboundReferralAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تسجيل الاعتذار عن الإحالة',
    };
  }
}
