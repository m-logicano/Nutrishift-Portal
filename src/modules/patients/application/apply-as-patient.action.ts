'use server';

import { auth } from '@/auth';
import { revalidatePath, revalidateTag } from 'next/cache';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { ApplyAsPatientInputSchema, type ApplyAsPatientInput } from '../domain/patient.types';
import { ERPNextPatientGateway } from '../infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '../infrastructure/erpnext-customer.gateway';
import { ERPNextAddressGateway } from '../infrastructure/erpnext-address.gateway';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { getCountryEnglishName } from '@/lib/locations/location-helpers';
import { formatZodError, extractZodFieldErrors } from '@/lib/validation/zod-error';
import { triggerPatientExternalSyncSafe } from '@/modules/integrations/application/patient-external-sync.service';
import { normalizePhoneDual } from '../domain/phone-normalizer';

export interface ApplyAsPatientResult {
  success: boolean;
  patientId?: string;
  code?: 'EXISTING_CLINIC_PATIENT' | 'EXISTING_CLINIC_PATIENT_FAMILY';
  error?: string;
  fieldErrors?: Record<string, string>;
}

const PENDING_CUSTOMER_SENTINEL = 'PENDING_CUSTOMER';

function revalidatePatientActivationCaches(userEmail: string, customerId?: string | null): void {
  revalidatePath('/');
  revalidatePath('/dashboard');
  revalidatePath('/book');
  revalidateTag(`customer-${userEmail}`, { expire: 0 });
  revalidateTag(`patient-email-${userEmail}`, { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });
  if (customerId) {
    revalidateTag(`patient-cust-${customerId}`, { expire: 0 });
  }
}

/**
 * Server action to submit customer patient intake, create an ERPNext Patient record
 * on the 'free' tier, persist optional residency address, and link to their Customer billing account.
 */
export async function applyAsPatientAction(
  rawInput: ApplyAsPatientInput
): Promise<ApplyAsPatientResult> {
  try {
    const session = await auth();
    const userEmail = session?.user?.email?.trim().toLowerCase();

    if (!session || !userEmail) {
      return {
        success: false,
        error: 'Unauthorized. Please sign in to activate your medical record.',
      };
    }

    const parseResult = ApplyAsPatientInputSchema.safeParse(rawInput);
    if (!parseResult.success) {
      return {
        success: false,
        error: formatZodError(parseResult.error),
        fieldErrors: extractZodFieldErrors(parseResult.error),
      };
    }

    const input = parseResult.data;
    const phoneIso = (input.phoneCountry || input.countryCode || 'eg').toLowerCase();
    const normalizedPhone = validatePhoneNumber(input.mobile, undefined, phoneIso).formatted || input.mobile;
    const resolvedCountry = input.countryCode
      ? getCountryEnglishName(input.countryCode)
      : input.country || 'Egypt';

    // Check if user already has an active patient record
    const { patient: existingPatient, customer: existingCustomer } =
      await resolvePatientByIdentifier(userEmail, { skipCache: true });

    if (existingPatient) {
      if ((existingPatient.status || '').trim().toLowerCase() === 'disabled') {
        return {
          success: false,
          error: 'تم تعطيل ملفك الطبي. يرجى التواصل مع العيادة لإعادة التفعيل.',
        };
      }
      revalidatePatientActivationCaches(
        userEmail,
        existingPatient.customer || existingCustomer?.name
      );
      return {
        success: true,
        patientId: existingPatient.name,
      };
    }

    const rawCustomerId = input.customerId?.trim();
    let resolvedCustomerId =
      rawCustomerId && rawCustomerId !== PENDING_CUSTOMER_SENTINEL ? rawCustomerId : '';
    if (!resolvedCustomerId && existingCustomer) {
      resolvedCustomerId = existingCustomer.name;
    }

    // If still no customer ID, create or find customer
    if (!resolvedCustomerId) {
      const customerGateway = new ERPNextCustomerGateway();
      let cust = await customerGateway.findCustomerByIdentifier(userEmail, { skipCache: true });
      if (!cust) {
        cust = await customerGateway.createCustomer({
          customer_name: input.patientName,
          email_id: userEmail,
          mobile_no: normalizedPhone,
        });
      }
      resolvedCustomerId = cust.name;
    }

    const patientGateway = new ERPNextPatientGateway();

    // Prevent creating a duplicate Patient chart when this phone already belongs to a clinic Patient
    if (typeof patientGateway.findPatientsByPhone === 'function') {
      const dualPhone = normalizePhoneDual(normalizedPhone);
      const phoneCandidates = await patientGateway.findPatientsByPhone([
        dualPhone.e164,
        dualPhone.rawLocal,
        dualPhone.digitsOnly,
      ]);
      if (phoneCandidates.length > 0) {
        const activeMatches = phoneCandidates.filter(
          (p) => (p.status || 'Active').trim().toLowerCase() !== 'disabled'
        );
        const isFamilyShared = activeMatches.length > 1;
        return {
          success: false,
          code: isFamilyShared ? 'EXISTING_CLINIC_PATIENT_FAMILY' : 'EXISTING_CLINIC_PATIENT',
          error: isFamilyShared
            ? 'رقم الهاتف هذا مشترك بين أكثر من فرد في نفس العائلة. يرجى التواصل مع استقبال العيادة لربط ملفك المحدد.'
            : 'رقم الهاتف هذا مسجل بالفعل لملف طبي في العيادة. يمكنك تأكيد ملكية الرقم عبر رمز واتساب لربط ملفك الآن.',
        };
      }
    }

    const fullPatientName = input.patientName.trim();

    const patientDoc = await patientGateway.createPatient({
      first_name: fullPatientName,
      middle_name: '',
      last_name: '',
      patient_name: fullPatientName,
      customer: resolvedCustomerId,
      sex: input.sex,
      dob: input.dob,
      mobile: normalizedPhone,
      email: userEmail,
      country: resolvedCountry,
      custom_subscription_tier: 'free',
      medical_history: input.medicalHistory || input.healthGoals || undefined,
      allergies: input.allergies || undefined,
      custom_family_role: 'Primary Account Holder',
    });

    if (input.governorate || input.city) {
      const addressGateway = new ERPNextAddressGateway();
      await addressGateway.syncAddressForEntity({
        title: `${input.patientName.trim()} - Home`,
        line1: input.city || input.governorate || 'Home Address',
        city: input.city || undefined,
        state: input.governorate || undefined,
        country: resolvedCountry,
        phone: normalizedPhone,
        is_primary_address: 1,
        links: [
          { link_doctype: 'Patient', link_name: patientDoc.name },
          { link_doctype: 'Customer', link_name: resolvedCustomerId },
        ],
      });
    }

    await triggerPatientExternalSyncSafe({
      patientId: patientDoc.name,
      customerId: resolvedCustomerId,
      familyRole: 'Primary Account Holder',
      fullName: input.patientName.trim(),
      email: userEmail,
      mobile: normalizedPhone,
      sex: input.sex,
      dob: input.dob,
      country: resolvedCountry,
      governorate: input.governorate || undefined,
      city: input.city || undefined,
      eventType: 'patient.created',
    });

    revalidatePatientActivationCaches(userEmail, resolvedCustomerId);

    return {
      success: true,
      patientId: patientDoc.name,
    };
  } catch (err: unknown) {
    const message = formatZodError(err, 'Failed to apply as patient');
    console.error('[applyAsPatientAction] Error activating patient profile:', err);
    return {
      success: false,
      error: message,
    };
  }
}
