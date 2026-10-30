import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { redis } from '@/lib/redis/client';
import { revalidateTag } from 'next/cache';
import { getPatientProfile } from '@/lib/erpnext/services';
import type { PlanTier } from '@/modules/subscriptions/types';

export const TierOverrideInputSchema = z.object({
  patientId: z.string().min(1, 'معرف المريض مطلوب'),
  newTier: z.enum(['free', 'starter', 'vip', 'intensive', 'elite']),
  reason: z.string().min(3, 'يجب توضيح سبب تغيير الباقة للأغراض الرقابية'),
  expiresAt: z.string().optional(),
});

export type TierOverrideInput = z.infer<typeof TierOverrideInputSchema>;

export interface TierOverrideResult {
  success: boolean;
  previousTier: string;
  newTier: string;
  patientId: string;
}

/**
 * Manually updates a patient's subscription tier in ERPNext.
 * Used for direct cash/InstaPay payments, partner comps, or administrative corrections.
 */
export async function overridePatientTier(
  input: TierOverrideInput,
  actor: { email: string; role: string }
): Promise<TierOverrideResult> {
  const parsed = TierOverrideInputSchema.parse(input);

  // 1. Fetch current patient profile to know previous tier
  const currentProfile = await getPatientProfile(parsed.patientId);
  if (!currentProfile) {
    throw new Error(`تعذر العثور على ملف المريض: ${parsed.patientId}`);
  }

  const previousTier = currentProfile.custom_subscription_tier || 'free';

  // 2. Update custom_subscription_tier on Patient doc in ERPNext
  await erpnext.put(
    `/api/resource/Patient/${encodeURIComponent(parsed.patientId)}`,
    z.any(),
    {
      custom_subscription_tier: parsed.newTier,
    }
  );

  // 3. Invalidate caches for instant UI update
  revalidateTag(`patient-${parsed.patientId}`, { expire: 0 });
  revalidateTag('doctype-patient', { expire: 0 });

  // 4. If an expiry date is set, record it in Redis
  if (parsed.expiresAt) {
    const expiryKey = `tier-override-expiry:${parsed.patientId}`;
    const expiryDate = new Date(parsed.expiresAt);
    const ttlSeconds = Math.max(60, Math.floor((expiryDate.getTime() - Date.now()) / 1000));
    await redis.set(
      expiryKey,
      JSON.stringify({
        patientId: parsed.patientId,
        temporaryTier: parsed.newTier,
        revertTo: 'free',
        expiresAt: parsed.expiresAt,
        setBy: actor.email,
      }),
      'EX',
      ttlSeconds
    );
  }

  // 5. Append audit log
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'subscription.manual_override',
    targetType: 'Patient',
    targetId: parsed.patientId,
    metadata: {
      previousTier,
      newTier: parsed.newTier,
      reason: parsed.reason,
      expiresAt: parsed.expiresAt,
    },
  });

  return {
    success: true,
    previousTier,
    newTier: parsed.newTier,
    patientId: parsed.patientId,
  };
}
