import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { PatientDoc, PatientDocSchema } from '@/lib/erpnext/types';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import type { UpdatePatientMedicalDataInput } from '../domain/patient.types';
import { z } from 'zod';

const PatientListSchema = z.array(PatientDocSchema);

const PatientContactRowSchema = z.object({
  name: z.string(),
  patient_name: z.string().nullish(),
  mobile: z.string().nullish(),
  email: z.string().nullish(),
});
const PatientContactListSchema = z.array(PatientContactRowSchema);

export interface PatientContactSummary {
  readonly patientId: string;
  readonly patientName: string | null;
  readonly mobile: string | null;
  readonly email: string | null;
}

const OPTIONAL_PINNED_PATIENT_FIELDS = [
  'custom_primary_goal',
  'custom_pinned_food_recall_json',
  'custom_pinned_symptoms_json',
  'custom_pinned_inbody_json',
] as const;

const CORE_GATEWAY_PATIENT_FIELDS = [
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
  ...OPTIONAL_PINNED_PATIENT_FIELDS,
  'creation',
] as const;

const unavailableOptionalPatientFields = new Set<string>();

function extractMissingOptionalPatientField(err: unknown): string | null {
  if (!(err instanceof ERPNextApiError) || err.status !== 417) {
    return null;
  }
  const bodyText =
    typeof err.responseBody === 'string'
      ? err.responseBody
      : JSON.stringify(err.responseBody ?? '');
  const fullText = `${err.message} ${bodyText}`;
  const isMissingFieldError =
    fullText.includes('Field not permitted in query') ||
    fullText.includes('Unknown column') ||
    fullText.includes('Unknown field');
  if (!isMissingFieldError) {
    return null;
  }
  return OPTIONAL_PINNED_PATIENT_FIELDS.find((f) => fullText.includes(f)) ?? null;
}

function getActiveGatewayPatientFieldsJson(): string {
  return JSON.stringify(
    CORE_GATEWAY_PATIENT_FIELDS.filter((f) => !unavailableOptionalPatientFields.has(f))
  );
}

/** Clears cached optional-field exclusions (for unit tests). */
export function resetOptionalPatientFieldExclusions(): void {
  unavailableOptionalPatientFields.clear();
}

/**
 * Raised when ERPNext blocks deleting a Patient record due to linked DocTypes (HTTP 417 LinkExistsError).
 */
export class PatientHasLinkedRecordsError extends Error {
  readonly code = 'HAS_LINKED_RECORDS' as const;
  readonly patientId: string;
  readonly detail: string;

  constructor(patientId: string, detail: string) {
    super(`[ERPNextPatientGateway] Cannot delete linked patient ${patientId}: ${detail}`);
    this.name = 'PatientHasLinkedRecordsError';
    this.patientId = patientId;
    this.detail = detail;
  }
}

function isLinkExistsError(err: unknown): string | null {
  if (!(err instanceof ERPNextApiError) || err.status !== 417) {
    return null;
  }
  const bodyText =
    typeof err.responseBody === 'string'
      ? err.responseBody
      : JSON.stringify(err.responseBody ?? '');
  const fullText = `${err.message} ${bodyText}`;
  const isLinked =
    fullText.includes('LinkExistsError') ||
    fullText.includes('is linked with') ||
    fullText.includes('Cannot delete or cancel');
  return isLinked ? err.message : null;
}

export class ERPNextPatientGateway {
  private async queryPatientList(
    buildEndpoint: (fieldsJson: string) => string,
    fetchOptions?: { revalidate?: number | false; tags?: string[] }
  ): Promise<PatientDoc[]> {
    const maxAttempts = OPTIONAL_PINNED_PATIENT_FIELDS.length + 1;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const fieldsJson = getActiveGatewayPatientFieldsJson();
      try {
        const res = await erpnext.get<PatientDoc[]>(
          buildEndpoint(fieldsJson),
          PatientListSchema,
          fetchOptions
        );
        return res || [];
      } catch (err) {
        const missingOptional = extractMissingOptionalPatientField(err);
        if (missingOptional && !unavailableOptionalPatientFields.has(missingOptional)) {
          unavailableOptionalPatientFields.add(missingOptional);
          console.warn(
            `[ERPNextPatientGateway] Optional Patient field '${missingOptional}' is not provisioned in ERPNext; excluding it from list queries.`
          );
          continue;
        }
        throw err;
      }
    }
    return [];
  }
  /**
   * Find patient by explicit code or name (e.g. PAT-00100)
   */
  async findPatientByCode(
    code: string,
    options?: { skipCache?: boolean }
  ): Promise<PatientDoc | null> {
    const cleanCode = (code || '').trim();
    if (!cleanCode) return null;

    try {
      return await erpnext.get<PatientDoc>(
        `/api/resource/Patient/${encodeURIComponent(cleanCode)}`,
        PatientDocSchema,
        options?.skipCache ? { revalidate: 0 } : { tags: [`patient-${cleanCode}`], revalidate: 60 }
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
   * Batch-fetch lightweight contact fields (name, mobile, email) for multiple patient IDs.
   * Deduplicates IDs and chunks requests to respect ERPNext query limits.
   */
  async findPatientContactsByIds(
    patientIds: readonly string[]
  ): Promise<Map<string, PatientContactSummary>> {
    const uniqueIds = Array.from(
      new Set(patientIds.map((id) => id.trim()).filter((id) => id.length > 0))
    );
    const result = new Map<string, PatientContactSummary>();
    if (uniqueIds.length === 0) return result;

    const chunkSize = PATIENT_PROFILE_CONFIG.hoverPreview.contactBatchChunkSize;
    const fieldsJson = JSON.stringify(['name', 'patient_name', 'mobile', 'email']);

    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const chunk = uniqueIds.slice(i, i + chunkSize);
      const params = new URLSearchParams({
        filters: JSON.stringify([['name', 'in', chunk]]),
        fields: fieldsJson,
        limit_page_length: String(chunk.length),
      });
      const rows = await erpnext.get<z.infer<typeof PatientContactListSchema>>(
        `/api/resource/Patient?${params.toString()}`,
        PatientContactListSchema,
        { revalidate: 60 }
      );
      for (const row of rows ?? []) {
        result.set(row.name, {
          patientId: row.name,
          patientName: row.patient_name?.trim() || null,
          mobile: row.mobile?.trim() || null,
          email: row.email?.trim() || null,
        });
      }
    }

    return result;
  }

  /**
   * Find patients whose portal email matches cleanly without Next.js cache staleness.
   */
  async findPatientsByEmail(email: string): Promise<PatientDoc[]> {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return [];

    return this.queryPatientList(
      (fields) => {
        const params = new URLSearchParams({
          filters: JSON.stringify([['email', '=', cleanEmail]]),
          fields,
        });
        return `/api/resource/Patient?${params.toString()}`;
      },
      { revalidate: 0 }
    );
  }

  /**
   * Find patient by intake idempotency hash
   */
  async findPatientByIntakeHash(hash: string): Promise<PatientDoc | null> {
    const cleanHash = (hash || '').trim();
    if (!cleanHash) return null;

    try {
      const res = await this.queryPatientList(
        (fields) =>
          `/api/resource/Patient?filters=[["custom_intake_hash","=","${encodeURIComponent(cleanHash)}"]]&fields=${fields}`,
        { tags: [`patient-hash-${cleanHash}`], revalidate: 0 }
      );
      return res.length > 0 ? res[0] : null;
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
      return await this.queryPatientList(
        (fields) =>
          `/api/resource/Patient?filters=[["customer","=","${encodeURIComponent(cleanCustomer)}"]]&fields=${fields}`,
        { tags: [`patients-cust-${cleanCustomer}`], revalidate: 60 }
      );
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
        return await this.queryPatientList(
          (fields) =>
            `/api/resource/Patient?filters=[["mobile","in",[${quoted}]]]&fields=${fields}`,
          { tags: [`patients-phone-dual-${validPhones[0]}`], revalidate: 60 }
        );
      } catch (err) {
        console.error('[ERPNextPatientGateway] Error finding patients by dual phone:', err);
        throw err;
      }
    }

    const cleanDigits = phoneQuery.replace(/[^0-9]/g, '');
    if (!cleanDigits) return [];

    try {
      return await this.queryPatientList(
        (fields) =>
          `/api/resource/Patient?filters=[["mobile","like","%${encodeURIComponent(cleanDigits)}%"]]&fields=${fields}`,
        { tags: [`patients-phone-${cleanDigits}`], revalidate: 60 }
      );
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patients by phone:', err);
      throw err;
    }
  }

  /**
   * Create an ERPNext Patient record.
   * Preserves the full patient_name in first_name (with empty middle_name/last_name)
   * when no explicit split parts are supplied so Frappe's set_full_name() hook
   * never truncates multi-word names to only the first token.
   */
  async createPatient(data: {
    first_name: string;
    middle_name?: string;
    last_name?: string;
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
    custom_primary_goal?: string | null;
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
    const trimmedPatientName = (data.patient_name || data.first_name).trim();
    const hasExplicitNameParts =
      data.middle_name !== undefined || data.last_name !== undefined;
    const resolvedFirstName = hasExplicitNameParts
      ? data.first_name.trim()
      : trimmedPatientName;

    return erpnext.post<PatientDoc>(
      '/api/resource/Patient',
      PatientDocSchema,
      {
        first_name: resolvedFirstName,
        middle_name: data.middle_name ?? '',
        last_name: data.last_name ?? '',
        patient_name: trimmedPatientName,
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
        invite_user: 0,
        custom_family_role: data.custom_family_role || 'Primary Account Holder',
        ...(data.custom_primary_goal ? { custom_primary_goal: data.custom_primary_goal } : {}),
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
    primaryHealthcarePractitioner?: string | null;
    bloodGroup?: string | null;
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
    primaryGoal?: PatientPrimaryGoal | null;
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
    if (input.primaryHealthcarePractitioner !== undefined) {
      payload.primary_healthcare_practitioner = input.primaryHealthcarePractitioner;
    }
    if (input.bloodGroup !== undefined) payload.blood_group = input.bloodGroup;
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
    if (input.primaryGoal !== undefined) {
      payload.custom_primary_goal = input.primaryGoal;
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
      first_name: trimmedName,
      middle_name: '',
      last_name: '',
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
   * Admin staff update of Patient identity, contact, and non-clinical metadata.
   * Explicitly resets middle_name/last_name when updating patient_name so Frappe's
   * set_full_name() hook never concatenates stale name fragments.
   */
  async updatePatientIdentity(input: {
    patientId: string;
    patientName: string;
    mobile?: string | null;
    country?: string | null;
    dob?: string | null;
    sex?: 'Female' | 'Male' | 'Other' | null;
    maritalStatus?: string | null;
    occupation?: string | null;
    jobCompany?: string | null;
    referralSource?: string | null;
    status?: 'Active' | 'Disabled';
  }): Promise<PatientDoc> {
    const cleanId = (input.patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update patient identity');
    }

    const trimmedName = input.patientName.trim();
    const payload: Record<string, unknown> = {
      patient_name: trimmedName,
      first_name: trimmedName,
      middle_name: '',
      last_name: '',
    };

    if (input.mobile !== undefined) payload.mobile = input.mobile || null;
    if (input.country !== undefined) payload.country = input.country || null;
    if (input.dob !== undefined) payload.dob = input.dob || null;
    if (input.sex !== undefined) payload.sex = input.sex || null;
    if (input.maritalStatus !== undefined) payload.marital_status = input.maritalStatus || null;
    if (input.occupation !== undefined) payload.occupation = input.occupation || null;
    if (input.jobCompany !== undefined) payload.custom_job_company = input.jobCompany || null;
    if (input.referralSource !== undefined) {
      payload.custom_referral_source = input.referralSource || null;
    }
    if (input.status !== undefined) payload.status = input.status;

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      payload
    );
  }

  /**
   * Admin staff update of Patient insurance coverage fields (supports clearing to Self-Pay).
   */
  async updatePatientInsurance(input: {
    patientId: string;
    insuranceCompany: string | null;
    insurancePlan: string | null;
    insurancePolicyNo: string | null;
    insuranceCode: string | null;
    insuranceExpiry: string | null;
  }): Promise<PatientDoc> {
    const cleanId = (input.patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update insurance');
    }

    const payload: Record<string, unknown> = {
      custom_insurance_company: input.insuranceCompany || null,
      custom_insurance_plan: input.insurancePlan || null,
      custom_insurance_policy_no: input.insurancePolicyNo || null,
      custom_insurance_code: input.insuranceCode || null,
      custom_insurance_expiry: input.insuranceExpiry || null,
    };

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

  /**
   * Updates portal login email (and optional linked Customer ID) on a Patient record.
   */
  async updatePatientEmailAndCustomer(
    patientId: string,
    email: string,
    customerId?: string
  ): Promise<PatientDoc> {
    const cleanId = (patientId || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanId || !cleanEmail) {
      throw new Error('[ERPNextPatientGateway] patientId and email are required');
    }

    const payload: Record<string, unknown> = {
      email: cleanEmail,
      invite_user: 0,
    };
    if (customerId?.trim()) {
      payload.customer = customerId.trim();
    }

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      payload
    );
  }

  /**
   * Updates only Patient.status ('Active' | 'Disabled') without overwriting demographic fields.
   */
  async updatePatientStatus(
    patientId: string,
    status: 'Active' | 'Disabled'
  ): Promise<PatientDoc> {
    const cleanId = (patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update status');
    }

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      { status }
    );
  }

  /**
   * Permanently deletes an unlinked Patient record in ERPNext.
   * Classifies HTTP 417 LinkExistsError as PatientHasLinkedRecordsError.
   */
  async deletePatient(patientId: string): Promise<void> {
    const cleanId = (patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to delete patient');
    }

    try {
      await erpnext.delete(
        `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
        z.unknown(),
        { revalidate: 0 }
      );
    } catch (err) {
      const linkDetail = isLinkExistsError(err);
      if (linkDetail) {
        throw new PatientHasLinkedRecordsError(cleanId, linkDetail);
      }
      throw err;
    }
  }
}

export const erpnextPatientGateway = new ERPNextPatientGateway();
