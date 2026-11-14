'use server';

import { revalidateTag } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import { REFERRAL_CACHE_TAGS } from '@/config/referrals';
import {
  CloseReferralLoopInputSchema,
  type CloseReferralLoopInput,
  type ClinicalReferral,
} from '../domain/referral.types';
import { ReferralStatus } from '../domain/referral-enums';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';
import { referralEventDispatcher } from '../infrastructure/referral-event-dispatcher';

export async function closeReferralLoopAction(input: CloseReferralLoopInput): Promise<{
  success: boolean;
  referral?: ClinicalReferral;
  error?: string;
}> {
  try {
    const staff = await requireStaff();

    const parsed = CloseReferralLoopInputSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'بيانات إغلاق الإحالة غير صالحة' };
    }

    const { referralId, findingsSummary, findingsDocumentUrl } = parsed.data;
    const existing = await referralCacheRepo.getById(referralId);
    if (!existing) {
      return { success: false, error: 'الإحالة غير موجودة بالسجل' };
    }

    const now = new Date().toISOString();
    const updated = await referralCacheRepo.update(referralId, {
      status: ReferralStatus.CLOSED_LOOP,
      response: {
        respondedAt: existing.response?.respondedAt || now,
        respondedBy: existing.response?.respondedBy || staff.name || staff.email || staff.userId,
        findingsSummary,
        findingsDocumentUrl,
        responseNotes: existing.response?.responseNotes,
        scheduledAppointmentId: existing.response?.scheduledAppointmentId,
        scheduledDateTime: existing.response?.scheduledDateTime,
      },
    });

    await referralEventDispatcher.dispatch({
      eventType: 'REFERRAL_LOOP_CLOSED',
      referral: updated,
      timestamp: now,
      actorId: staff.userId,
    });

    try {
      revalidateTag(REFERRAL_CACHE_TAGS.all, { expire: 0 });
      revalidateTag(REFERRAL_CACHE_TAGS.outbound, { expire: 0 });
      revalidateTag(REFERRAL_CACHE_TAGS.inbound, { expire: 0 });
    } catch {
      // Invalidation warning
    }

    return { success: true, referral: updated };
  } catch (err) {
    console.error('[closeReferralLoopAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل إغلاق حلقة الإحالة',
    };
  }
}
