'use server';

import { requireStaff } from '@/lib/auth/guards';
import {
  bookQuickAppointment,
  updateAppointmentStatus,
  getAppointmentsList,
  QuickBookingInput,
  type AppointmentFilters,
  type TodayAppointmentItem,
} from '@/modules/admin/appointment-desk';
import {
  uploadVaultDocument,
  approveVaultDocument,
} from '@/modules/admin/document-vault';
import {
  getClinicDefaults,
  updateClinicDefaults,
  ClinicDefaults,
} from '@/modules/admin/clinic-settings';
import { searchPatients } from '@/modules/admin/patient-directory';
import {
  overridePatientTier,
  type TierOverrideInput,
} from '@/modules/admin/subscription-override';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { syncMemberWithERPNext, getPatientProfile } from '@/lib/erpnext/services';
import { CreateWalkInPatientInputSchema, type CreateWalkInPatientInput } from '@/lib/erpnext/types';
import { revalidatePath, revalidateTag } from 'next/cache';

/**
 * Receptionist Booking Input (new clean-architecture schema)
 */
export interface ReceptionBookingInput {
  /** Resolved ERPNext patient ID (PAT-XXXXX) */
  patientId: string;
  patientName: string;
  patientEmail: string;
  practitionerId: string;
  /** Service catalog item ID */
  catalogItemId: string;
  appointmentDate: string; // YYYY-MM-DD
  slotStartTime: string;   // HH:mm
  currency?: 'EGP' | 'USD';
  notes?: string;
}

/**
 * Server Action: New Reception Booking (Clean Architecture)
 * Replaces legacy quickBookAppointmentAction for the rebuilt form.
 */
export async function receptionBookAppointmentAction(data: ReceptionBookingInput) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    // Resolve patient email from ERPNext (needed by bookAppointment to resolve the patient)
    let resolvedEmail = data.patientEmail;
    if (!resolvedEmail || resolvedEmail.includes('@portal.nutri-shift.com')) {
      // Try to get real email from ERPNext patient profile
      const profile = await getPatientProfile(data.patientId);
      if (profile?.email && !profile.email.includes('@portal.nutri-shift.com')) {
        resolvedEmail = profile.email;
      } else {
        // Fall back to patientId-based stub (bookAppointment will fetch by this email if it works,
        // or we pass the patientEmail stub and the patient will be resolved by phone in ERPNext)
        resolvedEmail = data.patientEmail;
      }
    }

    const cleanNotes = (data.notes && data.notes !== '$undefined' && data.notes.trim())
      ? data.notes.trim()
      : undefined;

    const confirmation = await bookAppointment(
      {
        practitionerId: data.practitionerId,
        catalogItemId: data.catalogItemId,
        appointmentDate: data.appointmentDate,
        slotStartTime: data.slotStartTime,
        currency: data.currency ?? 'EGP',
        notes: cleanNotes,
        // Pass resolved patientId so bookAppointment skips email lookup
        patientId: data.patientId,
      },
      resolvedEmail
    );

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      appointmentId: confirmation.appointmentId,
      patientId: confirmation.patientId,
      queueToken: confirmation.bookingSequenceNumber,
      serviceName: confirmation.serviceName,
      paidAmount: confirmation.priceSnapshot.applied_amount,
      currency: confirmation.priceSnapshot.currency,
      scheduledTime: confirmation.scheduledStartTime,
    };
  } catch (err: unknown) {
    console.error('[Reception Book Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل الموعد.',
    };
  }
}

/**
 * Server Action: Create Walk-In (Unregistered) Patient
 * Creates a new patient in ERPNext and returns their resolved PAT-ID.
 */
export async function createWalkInPatientAction(input: CreateWalkInPatientInput) {
  await requireStaff('admin', 'receptionist');

  const validated = CreateWalkInPatientInputSchema.parse(input);

  // Build a deterministic email if none provided (phone-based, portal subdomain)
  const cleanPhone = validated.phone.replace(/[^0-9]/g, '');
  const resolvedEmail = validated.email?.trim() || `${cleanPhone}@portal.nutri-shift.com`;

  try {
    const syncResult = await syncMemberWithERPNext({
      email: resolvedEmail,
      name: validated.patientName,
      phone: validated.phone,
      country: validated.governorate || 'Egypt',
      sex: validated.sex,
      dob: validated.dob,
      custom_insurance_company: validated.insuranceCompany,
      custom_insurance_policy_no: validated.insurancePolicyNo,
      custom_insurance_code: validated.insuranceCode,
      custom_insurance_plan: validated.insurancePlan,
      custom_insurance_expiry: validated.insuranceExpiry,
      custom_job_company: validated.jobCompany,
      custom_referral_source: validated.referralSource,
    });

    const patientId = syncResult.patient?.name;
    if (!patientId) {
      throw new Error('Failed to register patient in ERPNext.');
    }

    revalidateTag('doctype-patient', { expire: 0 });

    return {
      success: true as const,
      patientId,
      patientName: syncResult.patient?.patient_name || validated.patientName,
      email: resolvedEmail,
      phone: validated.phone,
      sex: validated.sex,
      dob: validated.dob,
    };
  } catch (err: unknown) {
    console.error('[Create Walk-In Patient Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل المريض.',
    };
  }
}

/**
 * Server Action: Quick Patient Intake & Appointment Booking (Legacy — kept for backward compat)
 * @deprecated Use receptionBookAppointmentAction instead.
 */
export async function quickBookAppointmentAction(data: QuickBookingInput) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    const result = await bookQuickAppointment(data, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      appointmentId: result.appointmentId,
      patientId: result.patientId,
    };
  } catch (err: unknown) {
    console.error('[Quick Book Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل الموعد السريع.',
    };
  }
}

/**
 * Server Action: 1-Click Check-in or Appointment Status Update
 */
export async function updateAppointmentStatusAction(
  appointmentId: string,
  newStatus: 'Checked In' | 'Closed' | 'Cancelled'
) {
  const staff = await requireStaff('admin', 'receptionist');

  try {
    await updateAppointmentStatus(appointmentId, newStatus, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return { success: true };
  } catch (err: unknown) {
    console.error('[Status Update Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تحديث حالة الموعد.',
    };
  }
}

/**
 * Server Action: Filter & Query Appointments List
 */
export async function getAppointmentsListAction(filters?: AppointmentFilters): Promise<{
  success: boolean;
  appointments: TodayAppointmentItem[];
  error?: string;
}> {
  await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const appointments = await getAppointmentsList(filters);
    return { success: true, appointments };
  } catch (err: unknown) {
    console.error('[Get Appointments List Action Error]:', err);
    return {
      success: false,
      appointments: [],
      error: err instanceof Error ? err.message : 'فشل تحميل قائمة المواعيد.',
    };
  }
}

/**
 * Server Action: Upload / Attach Document to Patient Vault
 */
export async function uploadDocumentAction(data: {
  patientId: string;
  fileName: string;
  fileUrl: string;
  category?: string;
  status?: 'approved' | 'pending_review';
}) {
  const staff = await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const doc = await uploadVaultDocument(data, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/documents');
    revalidatePath('/admin/dashboard');

    return { success: true, document: doc };
  } catch (err: unknown) {
    console.error('[Upload Document Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل رفع المستند إلى الخزينة.',
    };
  }
}

/**
 * Server Action: Approve Diet Plan or Document in Vault
 */
export async function approveDocumentAction(documentId: string, patientId: string) {
  const staff = await requireStaff('admin', 'dietitian');

  try {
    await approveVaultDocument(documentId, patientId, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/documents');
    revalidatePath('/admin/dashboard');

    return { success: true };
  } catch (err: unknown) {
    console.error('[Approve Document Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل اعتماد المستند.',
    };
  }
}

/**
 * Server Action: Update Pre-configured Clinic Defaults (JSON config in ERPNext)
 */
export async function updateClinicDefaultsAction(updated: Partial<ClinicDefaults>) {
  const staff = await requireStaff('admin');

  try {
    const saved = await updateClinicDefaults(updated, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return { success: true, defaults: saved };
  } catch (err: unknown) {
    console.error('[Update Clinic Defaults Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ إعدادات العيادة في ERPNext.',
    };
  }
}

/**
 * Server Action: Search Patients for Quick-Lookup and Command Palette
 */
export async function searchPatientsAction(query: string) {
  await requireStaff('admin', 'receptionist', 'dietitian');

  try {
    const patients = await searchPatients(query, 10);
    return { success: true as const, patients };
  } catch (err: unknown) {
    console.error('[Search Patients Action Error]:', err);
    return {
      success: false as const,
      patients: [],
      error: err instanceof Error ? err.message : 'فشل البحث عن المرضى.',
    };
  }
}

/**
 * Server Action: Manual Subscription Tier Override (Admin Only)
 */
export async function overridePatientTierAction(input: TierOverrideInput) {
  const staff = await requireStaff('admin');

  try {
    const result = await overridePatientTier(input, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath(`/admin/patients/${input.patientId}`);
    revalidatePath('/admin/patients');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      previousTier: result.previousTier,
      newTier: result.newTier,
    };
  } catch (err: unknown) {
    console.error('[Override Tier Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تحديث باقة المريض.',
    };
  }
}

/**
 * Server Action: Update Catalog Item Groups & Subscription Package Codes
 */
export async function updateCatalogConfigAction(data: {
  allowedItemGroups: string[];
  excludedItemGroups: string[];
  subscriptionPackageItemCodes: string[];
  excludedItemCodePrefixes?: string[];
}) {
  const staff = await requireStaff('admin');
  const defaults = await getClinicDefaults();
  await updateClinicDefaults(
    {
      catalogConfig: {
        ...defaults.catalogConfig,
        allowedItemGroups: data.allowedItemGroups,
        excludedItemGroups: data.excludedItemGroups,
        subscriptionPackageItemCodes: data.subscriptionPackageItemCodes,
        excludedItemCodePrefixes: data.excludedItemCodePrefixes ?? defaults.catalogConfig.excludedItemCodePrefixes,
      },
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

/**
 * Server Action: Update Practitioner -> Service Mapping
 */
export async function updatePractitionerServicesAction(data: Record<string, string[]>) {
  const staff = await requireStaff('admin');
  await updateClinicDefaults(
    {
      practitionerServices: data,
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

/**
 * Server Action: Update Practitioner Pricing & Duration Overrides
 */
export async function updatePractitionerPricingAction(
  data: Record<string, Record<string, { rateEgp?: number; durationMinutes?: number }>>
) {
  const staff = await requireStaff('admin');
  await updateClinicDefaults(
    {
      practitionerPricing: data,
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

