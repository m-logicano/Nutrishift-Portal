'use server';

import { revalidateTag } from 'next/cache';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { ERPNextPatientGateway } from '../infrastructure/erpnext-patient.gateway';
import { z } from 'zod';
import { FamilyRoleSchema } from '../domain/patient.types';
import { triggerPatientExternalSyncSafe } from '@/modules/integrations/application/patient-external-sync.service';

const RegisterPatientProfileSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  patientName: z.string().min(2, 'Patient name must be at least 2 characters'),
  dob: z.string().optional(),
  sex: z.enum(['Male', 'Female', 'Other']).default('Female'),
  mobile: z.string().optional(),
  email: z.string().email().optional(),
  country: z.string().default('Egypt'),
  familyRole: FamilyRoleSchema.default('Primary Account Holder'),
  primaryPatientId: z.string().optional(),
});

export type RegisterPatientProfileInput = z.input<typeof RegisterPatientProfileSchema>;
export type RegisterPatientProfileData = z.infer<typeof RegisterPatientProfileSchema>;

export async function registerPatientProfileAction(
  input: RegisterPatientProfileInput,
  gateway = new ERPNextPatientGateway()
): Promise<{ success: boolean; patientId?: string; error?: string }> {
  const parsed = RegisterPatientProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Invalid input data' };
  }

  const { customerId, patientName, dob, sex, mobile, email, country, familyRole, primaryPatientId } = parsed.data;

  try {
    const trimmedName = patientName.trim();
    const patientDoc = await gateway.createPatient({
      first_name: trimmedName,
      middle_name: '',
      last_name: '',
      patient_name: trimmedName,
      customer: customerId,
      dob,
      sex,
      mobile,
      email,
      country,
      custom_family_role: familyRole,
      custom_primary_patient: primaryPatientId,
    });

    await triggerPatientExternalSyncSafe({
      patientId: patientDoc.name,
      customerId,
      familyRole,
      primaryPatientId,
      fullName: patientName,
      email,
      mobile,
      sex,
      dob,
      country,
      eventType: 'patient.created',
    });

    revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
    revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });

    return {
      success: true,
      patientId: patientDoc.name,
    };
  } catch (err) {
    console.error('[Register Patient Profile Action] Error:', err);
    return {
      success: false,
      error: 'Failed to create patient record in clinical registry',
    };
  }
}
