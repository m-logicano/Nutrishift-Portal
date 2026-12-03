import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { PatientDoc, PatientDocSchema } from '@/lib/erpnext/types';
import type { UpdatePatientMedicalDataInput } from '../domain/patient.types';
import { z } from 'zod';

const PatientListSchema = z.array(PatientDocSchema);
const GATEWAY_PATIENT_FIELDS = JSON.stringify([
  'name',
  'patient_name',
  'customer',
  'mobile',
  'email',
  'status',
  'country',
  'blood_group',
  'sex',
  'dob',
  'custom_family_role',
  'custom_primary_patient',
  'custom_subscription_tier',
  'workflow_state',
  'custom_intake_hash',
  'medical_history',
  'allergies',
  'medication',
  'surgical_history',
  'tobacco_current_use',
  'other_risk_factors',
  'marital_status',
  'occupation',
  'custom_clinical_condition_tags',
  'custom_early_hunger_flag',
  'custom_target_weight_kg',
  'custom_eating_behavior_json',
  'custom_dietary_preferences_json',
  'custom_weight_history_json',
  'custom_lifestyle_activity_json',
  'custom_family_clinical_history_json',
  'custom_extra_clinical_fields_json',
  'custom_pinned_food_recall_json',
  'custom_pinned_symptoms_json',
  'custom_pinned_inbody_json',
  'creation',
]);

export class ERPNextPatientGateway {
  /**
   * Find patient by explicit code or name (e.g. PAT-00100)
   */
  async findPatientByCode(code: string): Promise<PatientDoc | null> {
    const cleanCode = (code || '').trim();
    if (!cleanCode) return null;

    try {
      return await erpnext.get<PatientDoc>(
        `/api/resource/Patient/${encodeURIComponent(cleanCode)}`,
        PatientDocSchema,
        { tags: [`patient-${cleanCode}`], revalidate: 60 }
      );
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      console.error('[ERPNextPatientGateway] Error finding patient by code:', err);
      throw err;
    }
  }

  /**
   * Find patient by intake idempotency hash
   */
  async findPatientByIntakeHash(hash: string): Promise<PatientDoc | null> {
    const cleanHash = (hash || '').trim();
    if (!cleanHash) return null;

    try {
      const res = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["custom_intake_hash","=","${encodeURIComponent(cleanHash)}"]]&fields=${GATEWAY_PATIENT_FIELDS}`,
        PatientListSchema,
        { tags: [`patient-hash-${cleanHash}`], revalidate: 0 }
      );
      return res && res.length > 0 ? res[0] : null;
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patient by intake hash:', err);
      throw err;
    }
  }

  /**
   * Search all patients linked to a specific Customer billing account
   */
  async findPatientsByCustomer(customerName: string): Promise<PatientDoc[]> {
    const cleanCustomer = (customerName || '').trim();
    if (!cleanCustomer) return [];

    try {
      const res = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["customer","=","${encodeURIComponent(cleanCustomer)}"]]&fields=${GATEWAY_PATIENT_FIELDS}`,
        PatientListSchema,
        { tags: [`patients-cust-${cleanCustomer}`], revalidate: 60 }
      );
      return res || [];
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patients by customer:', err);
      throw err;
    }
  }

  /**
   * Search patients by mobile number digits or array of formatted variations (dual query)
   */
  async findPatientsByPhone(phoneQuery: string | string[]): Promise<PatientDoc[]> {
    if (Array.isArray(phoneQuery)) {
      const validPhones = phoneQuery
        .map((p) => (p || '').trim())
        .filter((p) => p.length >= 8);
      if (validPhones.length === 0) return [];

      const quoted = validPhones.map((p) => `"${encodeURIComponent(p)}"`).join(',');
      try {
        const res = await erpnext.get<PatientDoc[]>(
          `/api/resource/Patient?filters=[["mobile","in",[${quoted}]]]&fields=${GATEWAY_PATIENT_FIELDS}`,
          PatientListSchema,
          { tags: [`patients-phone-dual-${validPhones[0]}`], revalidate: 60 }
        );
        return res || [];
      } catch (err) {
        console.error('[ERPNextPatientGateway] Error finding patients by dual phone:', err);
        throw err;
      }
    }

    const cleanDigits = phoneQuery.replace(/[^0-9]/g, '');
    if (!cleanDigits) return [];

    try {
      const res = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["mobile","like","%${encodeURIComponent(cleanDigits)}%"]]&fields=${GATEWAY_PATIENT_FIELDS}`,
        PatientListSchema,
        { tags: [`patients-phone-${cleanDigits}`], revalidate: 60 }
      );
      return res || [];
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patients by phone:', err);
      throw err;
    }
  }

  /**
   * Create an ERPNext Patient record
   */
  async createPatient(data: {
    first_name: string;
    patient_name: string;
    customer: string;
    sex?: 'Male' | 'Female' | 'Other';
    dob?: string;
    mobile?: string;
    email?: string;
    country?: string;
    workflow_state?: string;
    custom_intake_hash?: string;
    medical_history?: string;
    allergies?: string;
    occupation?: string;
    custom_subscription_tier?: string;
    custom_family_role?: string;
    custom_primary_patient?: string;
    custom_insurance_company?: string;
    custom_insurance_policy_no?: string;
    custom_insurance_code?: string;
    custom_insurance_plan?: string;
    custom_insurance_expiry?: string;
    custom_job_company?: string;
    custom_referral_source?: string;
  }): Promise<PatientDoc> {
    return erpnext.post<PatientDoc>(
      '/api/resource/Patient',
      PatientDocSchema,
      {
        first_name: data.first_name,
        patient_name: data.patient_name,
        customer: data.customer,
        sex: data.sex || 'Female',
        dob: data.dob || undefined,
        status: 'Active',
        country: data.country || 'Egypt',
        custom_subscription_tier: data.custom_subscription_tier || 'free',
        workflow_state: data.workflow_state || 'New',
        custom_intake_hash: data.custom_intake_hash || undefined,
        medical_history: data.medical_history || undefined,
        allergies: data.allergies || undefined,
        occupation: data.occupation || undefined,
        mobile: data.mobile || undefined,
        email: data.email || undefined,
        custom_family_role: data.custom_family_role || 'Primary Account Holder',
        custom_primary_patient: data.custom_primary_patient || undefined,
        custom_insurance_company: data.custom_insurance_company || undefined,
        custom_insurance_policy_no: data.custom_insurance_policy_no || undefined,
        custom_insurance_code: data.custom_insurance_code || undefined,
        custom_insurance_plan: data.custom_insurance_plan || undefined,
        custom_insurance_expiry: data.custom_insurance_expiry || undefined,
        custom_job_company: data.custom_job_company || undefined,
        custom_referral_source: data.custom_referral_source || undefined,
      }
    );
  }

  /**
   * Update existing patient medical data and history upon re-assessment
   */
  async updatePatientMedicalData(input: UpdatePatientMedicalDataInput): Promise<PatientDoc> {
    const { patientId, medicalHistory, allergies, occupation } = input;
    const cleanId = (patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update medical data');
    }

    const payload: Record<string, unknown> = {};
    if (medicalHistory !== undefined) payload.medical_history = medicalHistory;
    if (allergies !== undefined) payload.allergies = allergies;
    if (occupation !== undefined) payload.occupation = occupation;

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      payload
    );
  }

  /**
   * Atomically update structured clinical profile, grouped JSON sections, and core scalars (Feature 082)
   */
  async updateClinicalProfile(input: {
    patientId: string;
    medicalHistory?: string | null;
    medications?: string | null;
    allergies?: string | null;
    surgicalHistory?: string | null;
    tobaccoCurrentUse?: string | null;
    otherRiskFactors?: string | null;
    maritalStatus?: string | null;
    occupation?: string | null;
    clinicalConditionTags?: string[] | string | null;
    earlyHungerFlag?: boolean | number | null;
    targetWeightKg?: number | null;
    eatingBehavior?: Record<string, unknown> | string | null;
    dietaryPreferences?: Record<string, unknown> | string | null;
    weightHistory?: Record<string, unknown> | string | null;
    lifestyleActivity?: Record<string, unknown> | string | null;
    familyHistory?: Record<string, unknown> | string | null;
    extraFields?: Record<string, unknown> | string | null;
  }): Promise<PatientDoc> {
    const cleanId = (input.patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update clinical profile');
    }

    const payload: Record<string, unknown> = {};

    // Standard Native Fields
    if (input.medicalHistory !== undefined) payload.medical_history = input.medicalHistory;
    if (input.medications !== undefined) payload.medication = input.medications;
    if (input.allergies !== undefined) payload.allergies = input.allergies;
    if (input.surgicalHistory !== undefined) payload.surgical_history = input.surgicalHistory;
    if (input.tobaccoCurrentUse !== undefined) payload.tobacco_current_use = input.tobaccoCurrentUse;
    if (input.otherRiskFactors !== undefined) payload.other_risk_factors = input.otherRiskFactors;
    if (input.maritalStatus !== undefined) payload.marital_status = input.maritalStatus;
    if (input.occupation !== undefined) payload.occupation = input.occupation;

    // Core Custom Scalars & Tags
    if (input.clinicalConditionTags !== undefined) {
      payload.custom_clinical_condition_tags = Array.isArray(input.clinicalConditionTags)
        ? input.clinicalConditionTags.join(', ')
        : input.clinicalConditionTags;
    }
    if (input.earlyHungerFlag !== undefined) {
      payload.custom_early_hunger_flag = input.earlyHungerFlag ? 1 : 0;
    }
    if (input.targetWeightKg !== undefined) {
      payload.custom_target_weight_kg = input.targetWeightKg;
    }

    // Grouped Section JSONs
    const serializeJson = (val: unknown): string | null => {
      if (val === undefined || val === null) return null;
      return typeof val === 'string' ? val : JSON.stringify(val);
    };

    if (input.eatingBehavior !== undefined) {
      payload.custom_eating_behavior_json = serializeJson(input.eatingBehavior);
    }
    if (input.dietaryPreferences !== undefined) {
      payload.custom_dietary_preferences_json = serializeJson(input.dietaryPreferences);
    }
    if (input.weightHistory !== undefined) {
      payload.custom_weight_history_json = serializeJson(input.weightHistory);
    }
    if (input.lifestyleActivity !== undefined) {
      payload.custom_lifestyle_activity_json = serializeJson(input.lifestyleActivity);
    }
    if (input.familyHistory !== undefined) {
      payload.custom_family_clinical_history_json = serializeJson(input.familyHistory);
    }
    if (input.extraFields !== undefined) {
      payload.custom_extra_clinical_fields_json = serializeJson(input.extraFields);
    }

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      payload
    );
  }

  /**
   * Update self-service demographic and contact fields on Patient DocType.
   */
  async updatePatientDemographics(input: {
    patientId: string;
    patientName: string;
    mobile: string;
    country: string;
    dob?: string;
    sex?: 'Female' | 'Male' | null;
    bloodGroup?: string | null;
    maritalStatus?: string | null;
    occupation?: string | null;
  }): Promise<PatientDoc> {
    const cleanId = (input.patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update demographics');
    }

    const trimmedName = input.patientName.trim();
    const payload: Record<string, unknown> = {
      patient_name: trimmedName,
      first_name: trimmedName.split(/\s+/)[0] || trimmedName,
      mobile: input.mobile.trim(),
      country: input.country.trim(),
    };

    if (input.dob !== undefined) payload.dob = input.dob || null;
    if (input.sex !== undefined && input.sex !== null) payload.sex = input.sex;
    if (input.bloodGroup !== undefined) payload.blood_group = input.bloodGroup || null;
    if (input.maritalStatus !== undefined) payload.marital_status = input.maritalStatus || null;
    if (input.occupation !== undefined) payload.occupation = input.occupation || null;

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      payload
    );
  }

  /**
   * Update arbitrary custom fields on Patient DocType in ERPNext
   */
  async updateCustomFields(patientId: string, fields: Record<string, unknown>): Promise<PatientDoc> {
    const cleanId = (patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update custom fields');
    }
    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      fields
    );
  }
}

export const erpnextPatientGateway = new ERPNextPatientGateway();
