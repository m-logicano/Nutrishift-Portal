import 'server-only';
import { z } from 'zod';
import { erpnext } from './client';

export interface EnsurePatientPolicyParams {
  patientId: string;
  patientName: string;
  mobile: string;
  sex?: string;
  dob?: string;
  insurancePayor: string;
  insurancePlan?: string;
  policyNumber: string;
  policyExpiry?: string;
}

const DocResponseSchema = z.object({
  name: z.string(),
});

/**
 * Creates or links a Patient Insurance Policy in ERPNext
 */
export async function ensurePatientInsurancePolicy(
  params: EnsurePatientPolicyParams
): Promise<{ success: boolean; policyId?: string; error?: string }> {
  if (!params.patientId || !params.insurancePayor || !params.policyNumber) {
    return { success: false, error: 'Missing required insurance policy parameters.' };
  }

  try {
    // 1. Ensure the payor exists in ERPNext
    await ensurePayorExists(params.insurancePayor);

    // 2. Post Patient Insurance Policy
    const payload = {
      patient: params.patientId,
      patient_name: params.patientName,
      gender: params.sex || 'Female',
      mobile_number: params.mobile,
      insurance_payor: params.insurancePayor,
      insurance_plan: params.insurancePlan || undefined,
      policy_number: params.policyNumber,
      policy_expiry_date: params.policyExpiry || undefined,
    };

    const res = await erpnext.post<{ name: string }>(
      '/api/resource/Patient Insurance Policy',
      DocResponseSchema,
      payload
    );

    return { success: true, policyId: res.name };
  } catch (err: unknown) {
    console.warn('[ERPNext Insurance Policy Notice]:', err);
    // Non-fatal if Frappe permissions or minor validation fails, return graceful status
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create patient insurance policy.',
    };
  }
}

interface PayorLookup {
  name: string;
}

const PayorLookupSchema = z.object({
  name: z.string(),
});

/**
 * Ensures an Insurance Payor exists in ERPNext
 */
async function ensurePayorExists(payorName: string): Promise<void> {
  try {
    const list = await erpnext.get<PayorLookup[]>(
      `/api/resource/Insurance Payor?filters=[["insurance_payor_name","=","${encodeURIComponent(payorName)}"]]&fields=["name"]`,
      z.array(PayorLookupSchema),
      { revalidate: 3600 }
    );

    if (!list || list.length === 0) {
      await erpnext.post<{ name: string }>(
        '/api/resource/Insurance Payor',
        DocResponseSchema,
        {
          insurance_payor_name: payorName,
          disabled: 0,
        }
      );
    }
  } catch (err) {
    // If already exists or creation restricted, continue safely
    console.warn('[Ensure Payor Notice]:', err);
  }
}
