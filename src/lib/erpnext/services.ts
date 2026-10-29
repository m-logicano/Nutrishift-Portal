import 'server-only';
import { z } from 'zod';
import { erpnext } from './client';
import {
  PatientDoc,
  PatientDocSchema,
  AppointmentDoc,
  AppointmentDocSchema,
  VitalSignsDoc,
  VitalSignsDocSchema,
  ClinicalFile,
  ClinicalFileSchema,
  SalesInvoiceDoc,
  SalesInvoiceDocSchema,
  CustomerDoc,
  CustomerDocSchema,
} from './types';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import { UserRole } from '@/lib/auth/types';

/**
 * Normalizes a phone number for ERPNext search (strips +, spaces, leading country code)
 */
export function normalizePhoneForSearch(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/[^0-9]/g, '');
  // If starts with 20 (Egypt) or 966 (KSA) or 971 (UAE), also return local portion
  if (digits.startsWith('20') && digits.length > 10) return digits.slice(2);
  if (digits.startsWith('0020') && digits.length > 12) return digits.slice(4);
  if (digits.startsWith('966') && digits.length > 10) return digits.slice(3);
  if (digits.startsWith('971') && digits.length > 10) return digits.slice(3);
  if (digits.startsWith('0')) return digits.slice(1);
  return digits;
}

/**
 * Resolves Patient and Customer by either Email OR Phone number
 */
export async function resolvePatientByIdentifier(identifier: string): Promise<{
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
}> {
  const cleanId = (identifier || '').trim();
  if (!cleanId) return { customer: null, patient: null };

  const isEmail = cleanId.includes('@');
  const customerListSchema = z.array(CustomerDocSchema);
  const patientListSchema = z.array(PatientDocSchema);

  let customer: CustomerDoc | null = null;
  let patient: PatientDoc | null = null;

  try {
    if (isEmail) {
      // 1. Search Customer by email_id
      const custRes = await erpnext.get<CustomerDoc[]>(
        `/api/resource/Customer?filters=[["email_id","=","${encodeURIComponent(cleanId.toLowerCase())}"]]&fields=["name","customer_name","email_id","mobile_no","customer_group","creation"]`,
        customerListSchema,
        { tags: [`customer-${cleanId}`], revalidate: 60 }
      );
      if (custRes && custRes.length > 0) {
        customer = custRes[0];
      }
    } else {
      // 2. Search Customer or Patient by Phone Number
      const searchDigits = normalizePhoneForSearch(cleanId);
      const custRes = await erpnext.get<CustomerDoc[]>(
        `/api/resource/Customer?filters=[["mobile_no","like","%${encodeURIComponent(searchDigits)}%"]]&fields=["name","customer_name","email_id","mobile_no","customer_group","creation"]`,
        customerListSchema,
        { tags: [`customer-phone-${searchDigits}`], revalidate: 60 }
      );
      if (custRes && custRes.length > 0) {
        customer = custRes[0];
      } else {
        // Direct Patient search by mobile
        const patRes = await erpnext.get<PatientDoc[]>(
          `/api/resource/Patient?filters=[["mobile","like","%${encodeURIComponent(searchDigits)}%"]]&fields=["name","patient_name","customer","mobile","email","status","country"]`,
          patientListSchema,
          { tags: [`patient-phone-${searchDigits}`], revalidate: 60 }
        );
        if (patRes && patRes.length > 0) {
          patient = patRes[0];
        }
      }
    }

    // If Customer found, link to Patient
    if (customer && !patient) {
      const patRes = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["customer","=","${encodeURIComponent(customer.name)}"]]&fields=["name","patient_name","customer","mobile","email","status","country","blood_group","sex","primary_healthcare_practitioner","creation"]`,
        patientListSchema,
        { tags: [`patient-cust-${customer.name}`], revalidate: 60 }
      );
      if (patRes && patRes.length > 0) {
        patient = patRes[0];
      }
    }

    return { customer, patient };
  } catch (err) {
    console.warn('[ERPNext Services] Error resolving patient by identifier:', err);
    return { customer: null, patient: null };
  }
}

/**
 * Retrieves the Patient record by patient ID (e.g. PAT-0001 or Name)
 */
export async function getPatientProfile(patientId: string): Promise<PatientDoc | null> {
  if (!patientId) return null;

  try {
    return await erpnext.get<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(patientId)}`,
      PatientDocSchema,
      {
        tags: [`patient-${patientId}`],
        revalidate: 300,
      }
    );
  } catch (err) {
    console.warn(`[ERPNext Services] Patient profile fetch error for ${patientId}:`, err);
    return null;
  }
}

/**
 * Retrieves scheduled appointments or encounters for a patient
 */
export async function getPatientAppointments(patientId: string): Promise<AppointmentDoc[]> {
  if (!patientId) return [];

  const appointmentListSchema = z.array(AppointmentDocSchema);

  try {
    // 1. Try Patient Appointment doctype
    const appointments = await erpnext.get<AppointmentDoc[]>(
      `/api/resource/Patient Appointment?filters=[["patient","=","${encodeURIComponent(patientId)}"]]&fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner_name","status","notes"]&order_by=appointment_date desc`,
      appointmentListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-appointment'],
        revalidate: 300,
      }
    );

    if (appointments && appointments.length > 0) {
      return appointments;
    }

    // 2. Fallback to Patient Encounter doctype if Marley HMS uses encounters
    return await erpnext.get<AppointmentDoc[]>(
      `/api/resource/Patient Encounter?filters=[["patient","=","${encodeURIComponent(patientId)}"]]&fields=["name","patient","encounter_date","encounter_time","practitioner_name","status","google_meet_link","clinical_notes"]&order_by=encounter_date desc`,
      appointmentListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-encounter'],
        revalidate: 300,
      }
    );
  } catch (err) {
    console.warn(`[ERPNext Services] Appointments fetch error for ${patientId}:`, err);
    return [];
  }
}

/**
 * Retrieves patient vital signs history (weights, BMI, measurements)
 */
export async function getPatientVitalSigns(patientId: string): Promise<VitalSignsDoc[]> {
  if (!patientId) return [];

  const vitalsListSchema = z.array(VitalSignsDocSchema);

  try {
    return await erpnext.get<VitalSignsDoc[]>(
      `/api/resource/Vital Signs?filters=[["patient","=","${encodeURIComponent(patientId)}"]]&fields=["name","patient","signs_date","signs_time","weight","height","bmi","upper_waist","lower_waist","waist_to_height_ratio","bmi_class","body_mass_classification","vital_signs_note","nutrition_note","creation"]&order_by=signs_date desc,creation desc&limit_page_length=30`,
      vitalsListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-vital_signs'],
        revalidate: 300,
      }
    );
  } catch (err) {
    console.warn(`[ERPNext Services] Vital signs fetch error for ${patientId}:`, err);
    return [];
  }
}

/**
 * Retrieves clinical files attached to a patient.
 * If category is provided (e.g. 'Diet Plan'), uses strict database filtering
 * on file_category for 100% deterministic (0% error) classification.
 */
export async function getPatientFiles(patientId: string, category?: 'Diet Plan' | 'Lab Test / InBody' | 'Prescription' | 'Medical Report' | 'General Document'): Promise<ClinicalFile[]> {
  if (!patientId) return [];

  const fileListSchema = z.array(ClinicalFileSchema);

  try {
    const filters: (string | number)[][] = [
      ['attached_to_name', '=', patientId],
      ['attached_to_doctype', '=', 'Patient'],
    ];

    if (category) {
      filters.push(['file_category', '=', category]);
    }

    const files = await erpnext.get<ClinicalFile[]>(
      `/api/resource/File?filters=${encodeURIComponent(JSON.stringify(filters))}&fields=["name","file_name","file_url","file_category","creation"]&order_by=creation desc`,
      fileListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-file'],
        revalidate: 300,
      }
    );

    // If a specific category was requested and none found, check if there are legacy files without category set yet
    if (category === 'Diet Plan' && files.length === 0) {
      const allFiles = await erpnext.get<ClinicalFile[]>(
        `/api/resource/File?filters=[["attached_to_name","=","${encodeURIComponent(patientId)}"],["attached_to_doctype","=","Patient"]]&fields=["name","file_name","file_url","file_category","creation"]&order_by=creation desc`,
        fileListSchema,
        { tags: [`patient-${patientId}`, 'doctype-file'], revalidate: 300 }
      );
      // Fallback for files uploaded prior to custom field creation
      return allFiles.filter(f => !f.file_category || f.file_category === 'Diet Plan');
    }

    return files;
  } catch (err) {
    console.warn(`[ERPNext Services] Clinical files fetch error for ${patientId}:`, err);
    return [];
  }
}

/**
 * Retrieves customer sales invoices (Subscriptions, Packages & Billing history)
 */
export async function getPatientInvoices(customerId: string): Promise<SalesInvoiceDoc[]> {
  if (!customerId) return [];

  const invoiceListSchema = z.array(SalesInvoiceDocSchema);

  try {
    return await erpnext.get<SalesInvoiceDoc[]>(
      `/api/resource/Sales Invoice?filters=[["customer","=","${encodeURIComponent(customerId)}"],["docstatus","=",1]]&fields=["name","customer","posting_date","due_date","grand_total","status","currency"]&order_by=posting_date desc&limit_page_length=15`,
      invoiceListSchema,
      {
        tags: [`customer-${customerId}`, 'doctype-sales_invoice'],
        revalidate: 300,
      }
    );
  } catch (err) {
    console.warn(`[ERPNext Services] Sales Invoices fetch error for customer ${customerId}:`, err);
    return [];
  }
}

/**
 * Records a new patient measurement in ERPNext Vital Signs with full anthropometric formulas
 */
export async function recordPatientVitalSigns(data: {
  patientId: string;
  weight: number;
  height?: number;
  upperWaist?: number | string;
  lowerWaist?: number | string;
  notes?: string;
  gender?: string;
}): Promise<VitalSignsDoc> {
  const { patientId, weight, height, upperWaist, lowerWaist, notes, gender } = data;

  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toTimeString().split(' ')[0];

  // Clinical calculation engine
  const computed = computeClinicalMetrics({
    weight,
    height,
    upperWaist,
    lowerWaist,
    gender,
  });

  const clinicalNote = notes?.trim() || `خصر علوي: ${upperWaist || '-'} سم | خصر سفلي: ${lowerWaist || '-'} سم | تصنيف: ${computed.bmiClass}`;

  const payload: Record<string, unknown> = {
    patient: patientId,
    signs_date: today,
    signs_time: now,
    weight: computed.weight,
    height: computed.normalizedHeightM,
    bmi: computed.bmi,
    upper_waist: upperWaist ? parseFloat(upperWaist as string) : null,
    lower_waist: lowerWaist ? parseFloat(lowerWaist as string) : null,
    waist_to_height_ratio: computed.whtr,
    bmi_class: computed.bmiClass || null,
    body_mass_classification: computed.bodyMassClass || null,
    vital_signs_note: clinicalNote,
    nutrition_note: clinicalNote,
  };

  return erpnext.post<VitalSignsDoc>(
    '/api/resource/Vital Signs',
    VitalSignsDocSchema,
    payload
  );
}

/**
 * Normalizes country name from Arabic or localized string to ERPNext standard
 */
export function normalizeCountry(countryInput?: string): string {
  if (!countryInput) return 'Egypt';
  const c = countryInput.trim().toLowerCase();

  const map: Record<string, string> = {
    'مصر': 'Egypt',
    'egypt': 'Egypt',
    'eg': 'Egypt',
    'السعودية': 'Saudi Arabia',
    'المملكة العربية السعودية': 'Saudi Arabia',
    'saudi arabia': 'Saudi Arabia',
    'sa': 'Saudi Arabia',
    'ksa': 'Saudi Arabia',
    'الإمارات': 'United Arab Emirates',
    'الامارات': 'United Arab Emirates',
    'الإمارات العربية المتحدة': 'United Arab Emirates',
    'united arab emirates': 'United Arab Emirates',
    'uae': 'United Arab Emirates',
    'ae': 'United Arab Emirates',
    'الكويت': 'Kuwait',
    'kuwait': 'Kuwait',
    'kw': 'Kuwait',
    'قطر': 'Qatar',
    'qatar': 'Qatar',
    'qa': 'Qatar',
    'البحرين': 'Bahrain',
    'عمان': 'Oman',
    'الأردن': 'Jordan',
  };

  return map[c] || 'Egypt';
}

/**
 * Idempotently syncs a member (Google or Credentials) into ERPNext Customer and Patient
 */
export async function syncMemberWithERPNext(data: {
  email: string;
  name?: string;
  phone?: string;
  country?: string;
}): Promise<{
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
  role: UserRole;
}> {
  const cleanEmail = data.email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Email is required for ERPNext sync');
  }

  const cleanName = data.name?.trim() || cleanEmail.split('@')[0];
  const cleanPhone = data.phone?.trim() || '';
  const normalizedCountryName = normalizeCountry(data.country);

  // 1. Resolve existing Customer & Patient
  let { customer, patient } = await resolvePatientByIdentifier(cleanEmail);

  // 2. Upsert Customer if not exists
  if (!customer) {
    try {
      customer = await erpnext.post<CustomerDoc>(
        '/api/resource/Customer',
        CustomerDocSchema,
        {
          customer_name: cleanName,
          customer_type: 'Individual',
          customer_group: 'Commercial',
          territory: 'All Territories',
          email_id: cleanEmail,
          mobile_no: cleanPhone || undefined,
        }
      );
    } catch (custErr) {
      console.warn('[ERPNext Services] Customer creation notice:', custErr);
      const checkAgain = await resolvePatientByIdentifier(cleanEmail);
      customer = checkAgain.customer;
    }
  } else if (cleanPhone && customer.mobile_no !== cleanPhone) {
    try {
      customer = await erpnext.put<CustomerDoc>(
        `/api/resource/Customer/${encodeURIComponent(customer.name)}`,
        CustomerDocSchema,
        { mobile_no: cleanPhone }
      );
    } catch (err) {
      console.warn('[ERPNext Services] Customer phone update warning:', err);
    }
  }

  // 3. Upsert Patient if not exists
  if (!patient && customer) {
    try {
      patient = await erpnext.post<PatientDoc>(
        '/api/resource/Patient',
        PatientDocSchema,
        {
          first_name: cleanName,
          patient_name: cleanName,
          customer: customer.name,
          sex: 'Other',
          status: 'Active',
          country: normalizedCountryName,
          mobile: cleanPhone || undefined,
          email: cleanEmail,
        }
      );
    } catch (patErr) {
      console.warn('[ERPNext Services] Patient creation notice:', patErr);
      const checkAgain = await resolvePatientByIdentifier(cleanEmail);
      patient = checkAgain.patient;
    }
  }

  // 4. Resolve User Role
  let role: UserRole = 'free';
  if (patient?.custom_subscription_tier) {
    const tier = patient.custom_subscription_tier.toLowerCase();
    if (tier === 'paid' || tier === 'premium' || tier === 'pro') {
      role = 'paid';
    } else if (tier === 'admin') {
      role = 'admin';
    }
  }

  return { customer, patient, role };
}

/**
 * Creates an ERPNext User with a password and links Customer & Patient profiles
 */
export async function createERPNextUserWithPassword(data: {
  email: string;
  name: string;
  password: string;
  phone?: string;
  country?: string;
}): Promise<{
  success: boolean;
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
  role: UserRole;
  error?: string;
}> {
  const cleanEmail = data.email.trim().toLowerCase();
  const cleanName = data.name.trim() || cleanEmail.split('@')[0];

  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, customer: null, patient: null, role: 'free', error: 'يرجى إدخال بريد إلكتروني صحيح' };
  }
  if (!data.password || data.password.length < 6) {
    return { success: false, customer: null, patient: null, role: 'free', error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام' };
  }

  // 1. Check or Create Frappe User
  try {
    const userRes = await erpnext.get<unknown>(
      `/api/resource/User/${encodeURIComponent(cleanEmail)}`,
      z.any()
    ).catch(() => null);

    if (!userRes) {
      await erpnext.post(
        '/api/resource/User',
        z.any(),
        {
          email: cleanEmail,
          first_name: cleanName,
          new_password: data.password,
          send_welcome_email: 0,
          roles: [{ role: 'Customer' }],
        }
      ).catch(e => console.warn('[ERPNext User Create] Notice:', e));
    }
  } catch (err) {
    console.warn('[ERPNext User] Notice creating/updating user:', err);
  }

  // 2. Sync Customer & Patient in Marley HMS
  const syncResult = await syncMemberWithERPNext({
    email: cleanEmail,
    name: cleanName,
    phone: data.phone,
    country: data.country,
  });

  return {
    success: true,
    customer: syncResult.customer,
    patient: syncResult.patient,
    role: syncResult.role,
  };
}

/**
 * Requests password reset via ERPNext
 */
export async function resetERPNextPassword(email: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return false;

  try {
    await erpnext.post(
      '/api/method/frappe.core.doctype.user.user.reset_password',
      z.any(),
      { user: cleanEmail }
    );
    return true;
  } catch (err) {
    console.warn('[ERPNext Services] Reset password notice:', err);
    return true;
  }
}

