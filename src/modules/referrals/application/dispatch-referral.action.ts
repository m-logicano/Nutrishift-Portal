'use server';

import { revalidateTag } from 'next/cache';
import { randomUUID } from 'crypto';
import { requireStaff } from '@/lib/auth/guards';
import { REFERRAL_CACHE_TAGS } from '@/config/referrals';
import {
  DispatchReferralInputSchema,
  type DispatchReferralInput,
  type ClinicalReferral,
} from '../domain/referral.types';
import { ReferralStatus } from '../domain/referral-enums';
import { calculateSlaDeadlines } from '../domain/sla-evaluator';
import { referralCacheRepo } from '../infrastructure/referral-cache.repo';
import { erpNextReferralAdapter } from '../infrastructure/erpnext-referral.adapter';
import { referralEventDispatcher } from '../infrastructure/referral-event-dispatcher';

function generateReferralNumber(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `REF-${dateStr}-${randomSuffix}`;
}

export async function dispatchOutboundReferralAction(input: DispatchReferralInput): Promise<{
  success: boolean;
  referral?: ClinicalReferral;
  error?: string;
}> {
  try {
    const staff = await requireStaff();

    const parsed = DispatchReferralInputSchema.safeParse(input);
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map((i) => i.message).join(' | ');
      return { success: false, error: `بيانات الإحالة غير صالحة: ${errorMsg}` };
    }

    const data = parsed.data;
    const now = new Date();
    const referralId = randomUUID();
    const referralNumber = generateReferralNumber();
    const sla = calculateSlaDeadlines(data.urgency, now);

    const referral: ClinicalReferral = {
      id: referralId,
      referralNumber,
      patientId: data.patientId,
      patientName: data.patientName,
      patientPhone: data.patientPhone,
      orderingPractitionerId: staff.userId,
      orderingPractitionerName: staff.name || staff.email || 'طبيب المركز',
      scope: data.scope,
      targetFacilityType: data.targetFacilityType,
      targetOperatorId: data.targetOperatorId ?? null,
      targetOperatorName: data.targetOperatorName ?? null,
      targetTenantId: data.targetTenantId ?? null,
      targetTenantName: data.targetTenantName ?? null,
      contractedFacilityId: data.contractedFacilityId ?? null,
      externalFacilityName: data.externalFacilityName ?? null,
      externalFacilityAddress: data.externalFacilityAddress ?? null,
      externalContact: data.externalContact ?? null,
      specialtiesRequired: data.specialtiesRequired,
      reasons: data.reasons,
      referralGoal: data.referralGoal,
      clinicalNotes: data.clinicalNotes ?? '',
      urgency: data.urgency,
      status: ReferralStatus.PENDING,
      sla,
      preAuth: data.preAuth,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    // 1. Persist to Redis
    await referralCacheRepo.save(referral);

    // 2. Non-destructive sync to ERPNext Patient
    await erpNextReferralAdapter.syncReferralToPatientRecord(referral);

    // 3. Emit Domain Event
    await referralEventDispatcher.dispatch({
      eventType: 'REFERRAL_DISPATCHED',
      referral,
      timestamp: now.toISOString(),
      actorId: staff.userId,
    });

    // 4. Invalidate Cache Tags
    try {
      revalidateTag(REFERRAL_CACHE_TAGS.all, { expire: 0 });
      revalidateTag(REFERRAL_CACHE_TAGS.outbound, { expire: 0 });
    } catch {
      // Invalidation warning
    }

    return { success: true, referral };
  } catch (err) {
    console.error('[dispatchOutboundReferralAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل إصدار الإحالة الطبية',
    };
  }
}
