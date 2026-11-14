import 'server-only';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { formatClinicDateTime } from '@/lib/timezone';

const PatientTrialCheckSchema = z.object({
  name: z.string(),
  custom_trial_redeemed_at: z.string().optional().nullable(),
  custom_subscription_tier: z.string().optional().nullable(),
});

/**
 * Checks whether a patient is eligible for a free clinical trial
 */
export async function isTrialEligible(patientId: string): Promise<boolean> {
  if (!patientId) return false;

  try {
    const patient = await erpnext.get(
      `/api/resource/Patient/${encodeURIComponent(patientId)}?fields=["name","custom_trial_redeemed_at","custom_subscription_tier"]`,
      PatientTrialCheckSchema,
      { revalidate: 60 }
    );

    // If already redeemed, ineligible
    if (patient.custom_trial_redeemed_at) {
      return false;
    }

    // If already on a paid tier, ineligible
    if (patient.custom_subscription_tier && patient.custom_subscription_tier !== 'free') {
      return false;
    }

    return true;
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      return false;
    }
    console.error(`[Trial Check] Failed to check eligibility for ${patientId}:`, err);
    throw err;
  }
}

/**
 * Marks trial as consumed for the patient in ERPNext
 */
export async function consumeTrial(patientId: string): Promise<void> {
  if (!patientId) {
    throw new Error('patientId is required to consume trial');
  }

  await erpnext.put(
    `/api/resource/Patient/${encodeURIComponent(patientId)}`,
    PatientTrialCheckSchema,
    {
      custom_trial_redeemed_at: formatClinicDateTime(new Date()),
    },
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );

  revalidateTag(`patient-${patientId}`, 'max');
}
