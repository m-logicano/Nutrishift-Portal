import { PATIENT_EDIT_CONFIG } from '@/config/patient-profile';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import type { PatientDoc } from '@/lib/erpnext/types';
import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { getCountryEnglishName } from '@/lib/locations/location-helpers';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { setPortalAccountRevocationState } from '@/modules/auth/infrastructure/portal-revocation.repo';
import {
  triggerPatientExternalSyncSafe,
  type PatientExternalSyncTrigger,
} from '@/modules/integrations/application/patient-external-sync.service';
import {
  erpnextPatientGateway,
  type ERPNextPatientGateway,
} from '../infrastructure/erpnext-patient.gateway';
import {
  inferPhoneCountryIso,
  type AdminUpdateClinicalParsed,
  type AdminUpdateIdentityParsed,
  type AdminUpdateInsuranceParsed,
  type AdminUpdateNutritionSectionParsed,
  type NutritionEditableSectionKey,
} from '../domain/admin-patient-edit.types';

export interface StaffEditActor {
  readonly email: string;
  readonly staffRole: string;
}

export interface AdminEditPatientDeps {
  readonly patientGateway: Pick<
    ERPNextPatientGateway,
    | 'findPatientByCode'
    | 'updatePatientIdentity'
    | 'updatePatientInsurance'
    | 'updateClinicalProfile'
  >;
  readonly logAuditFn: (entry: AuditEntry) => Promise<void>;
  readonly syncExternalPatient: (trigger: PatientExternalSyncTrigger) => Promise<unknown>;
}

function createDefaultDeps(): AdminEditPatientDeps {
  return {
    patientGateway: erpnextPatientGateway,
    logAuditFn: logAudit,
    syncExternalPatient: triggerPatientExternalSyncSafe,
  };
}

/**
 * Raised when a patient record was modified by another actor after the dialog opened.
 */
export class PatientEditConflictError extends Error {
  readonly code = 'CONFLICT' as const;
  constructor(patientId: string) {
    super(`[AdminEditPatient] Stale write conflict detected for patientId=${patientId}`);
    this.name = 'PatientEditConflictError';
  }
}

/**
 * Raised when the target Patient DocType record does not exist in ERPNext.
 */
export class PatientNotFoundError extends Error {
  readonly code = 'NOT_FOUND' as const;
  constructor(patientId: string) {
    super(`[AdminEditPatient] Patient not found: patientId=${patientId}`);
    this.name = 'PatientNotFoundError';
  }
}

/**
 * Raised when a non-manager staff member attempts to alter Patient.status.
 */
export class PatientStatusForbiddenError extends Error {
  readonly code = 'STATUS_FORBIDDEN' as const;
  constructor(role: string) {
    super(`[AdminEditPatient] Role "${role}" is not authorized to change patient status`);
    this.name = 'PatientStatusForbiddenError';
  }
}

export interface AdminPatientEditServiceResult {
  readonly patient: PatientDoc;
  readonly changedFields: readonly string[];
  readonly noChanges: boolean;
}

const NUTRITION_SECTION_ERPNEXT_FIELD: Record<NutritionEditableSectionKey, keyof PatientDoc> = {
  eatingBehavior: 'custom_eating_behavior_json',
  dietaryPreferences: 'custom_dietary_preferences_json',
  weightHistory: 'custom_weight_history_json',
  lifestyleActivity: 'custom_lifestyle_activity_json',
  familyHistory: 'custom_family_clinical_history_json',
};

function normalizeComparableValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return JSON.stringify(value.map((item) => String(item).trim()).filter(Boolean));
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  return String(value).trim();
}

function computeChangedFields(
  pairs: ReadonlyArray<readonly [field: string, before: unknown, after: unknown]>
): string[] {
  const changed: string[] = [];
  for (const [field, before, after] of pairs) {
    if (normalizeComparableValue(before) !== normalizeComparableValue(after)) {
      changed.push(field);
    }
  }
  return changed;
}

function assertNotStale(current: PatientDoc, expectedModified?: string): void {
  if (!expectedModified || !current.modified) return;
  if (current.modified.trim() !== expectedModified.trim()) {
    throw new PatientEditConflictError(current.name);
  }
}

async function loadLivePatientOrThrow(
  patientId: string,
  expectedModified: string | undefined,
  deps: AdminEditPatientDeps
): Promise<PatientDoc> {
  const current = await deps.patientGateway.findPatientByCode(patientId, { skipCache: true });
  if (!current) {
    throw new PatientNotFoundError(patientId);
  }
  assertNotStale(current, expectedModified);
  return current;
}

function parseSectionRecord(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return { ...(raw as Record<string, unknown>) };
  }
  try {
    const parsed = JSON.parse(String(raw));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...(parsed as Record<string, unknown>) };
    }
  } catch {
    // Fallback to empty object if legacy string is malformed JSON
  }
  return {};
}

function mergeSectionRecord(
  existing: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...existing };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      delete merged[key];
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

function resolveNormalizedPhone(input: AdminUpdateIdentityParsed): string | null {
  if (!input.mobile) return null;
  const iso = inferPhoneCountryIso(input.country, input.countryCode, input.phoneCountry);
  return validatePhoneNumber(input.mobile, undefined, iso).formatted || input.mobile.trim();
}

function resolveNormalizedCountry(input: AdminUpdateIdentityParsed, current: PatientDoc): string | null {
  if (input.countryCode) {
    return getCountryEnglishName(input.countryCode);
  }
  if (input.country) {
    return input.country.trim();
  }
  return current.country?.trim() || null;
}

function canActorChangeStatus(staffRole: string): boolean {
  return (STAFF_ROLE_GROUPS.clinicManagement as readonly string[]).includes(staffRole);
}

/**
 * Staff update for Patient Identity, Contact, and Non-Clinical Metadata.
 * Enforces optimistic locking, status RBAC, PHI-free audit logging, and external sync.
 */
export async function updatePatientIdentityByStaff(
  actor: StaffEditActor,
  input: AdminUpdateIdentityParsed,
  deps: AdminEditPatientDeps = createDefaultDeps()
): Promise<AdminPatientEditServiceResult> {
  const current = await loadLivePatientOrThrow(input.patientId, input.expectedModified, deps);

  if (
    input.status !== undefined &&
    input.status !== current.status &&
    !canActorChangeStatus(actor.staffRole)
  ) {
    throw new PatientStatusForbiddenError(actor.staffRole);
  }

  const normalizedMobile = resolveNormalizedPhone(input);
  const resolvedCountry = resolveNormalizedCountry(input, current);
  const effectiveStatus =
    input.status !== undefined && canActorChangeStatus(actor.staffRole)
      ? input.status
      : undefined;

  const changedFields = computeChangedFields([
    ['patient_name', current.patient_name, input.patientName],
    ['mobile', current.mobile, normalizedMobile],
    ['country', current.country, resolvedCountry],
    ['dob', current.dob, input.dob],
    ['sex', current.sex, input.sex],
    ['marital_status', current.marital_status, input.maritalStatus],
    ['occupation', current.occupation, input.occupation],
    ['custom_job_company', current.custom_job_company, input.jobCompany],
    ['custom_referral_source', current.custom_referral_source, input.referralSource],
    ...(effectiveStatus !== undefined
      ? ([['status', current.status, effectiveStatus]] as const)
      : []),
  ]);

  if (changedFields.length === 0) {
    return { patient: current, changedFields: [], noChanges: true };
  }

  const updated = await deps.patientGateway.updatePatientIdentity({
    patientId: current.name,
    patientName: input.patientName,
    mobile: normalizedMobile,
    country: resolvedCountry,
    dob: input.dob,
    sex: input.sex,
    maritalStatus: input.maritalStatus,
    occupation: input.occupation,
    jobCompany: input.jobCompany,
    referralSource: input.referralSource,
    status: effectiveStatus,
  });

  if (effectiveStatus !== undefined && changedFields.includes('status')) {
    await setPortalAccountRevocationState([current.name], effectiveStatus === 'Disabled');
  }

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.identityUpdate,
    targetType: 'Patient',
    targetId: current.name,
    metadata: { changedFields },
  });

  const externalSyncTriggerFields = new Set(['patient_name', 'mobile', 'dob', 'sex', 'country']);
  if (changedFields.some((field) => externalSyncTriggerFields.has(field))) {
    const syncSex =
      updated.sex === 'Male' || updated.sex === 'Female' || updated.sex === 'Other'
        ? updated.sex
        : undefined;
    await deps.syncExternalPatient({
      patientId: updated.name,
      customerId: updated.customer || undefined,
      fullName: updated.patient_name || input.patientName,
      email: updated.email || undefined,
      mobile: updated.mobile || undefined,
      sex: syncSex,
      dob: updated.dob || undefined,
      country: updated.country || undefined,
      eventType: 'patient.updated',
    });
  }

  return { patient: updated, changedFields, noChanges: false };
}

/**
 * Staff update for Patient Medical Insurance fields (supports clearing to Self-Pay).
 */
export async function updatePatientInsuranceByStaff(
  actor: StaffEditActor,
  input: AdminUpdateInsuranceParsed,
  deps: AdminEditPatientDeps = createDefaultDeps()
): Promise<AdminPatientEditServiceResult> {
  const current = await loadLivePatientOrThrow(input.patientId, input.expectedModified, deps);

  const changedFields = computeChangedFields([
    ['custom_insurance_company', current.custom_insurance_company, input.insuranceCompany],
    ['custom_insurance_plan', current.custom_insurance_plan, input.insurancePlan],
    ['custom_insurance_policy_no', current.custom_insurance_policy_no, input.insurancePolicyNo],
    ['custom_insurance_code', current.custom_insurance_code, input.insuranceCode],
    ['custom_insurance_expiry', current.custom_insurance_expiry, input.insuranceExpiry],
  ]);

  if (changedFields.length === 0) {
    return { patient: current, changedFields: [], noChanges: true };
  }

  const updated = await deps.patientGateway.updatePatientInsurance({
    patientId: current.name,
    insuranceCompany: input.insuranceCompany,
    insurancePlan: input.insurancePlan,
    insurancePolicyNo: input.insurancePolicyNo,
    insuranceCode: input.insuranceCode,
    insuranceExpiry: input.insuranceExpiry,
  });

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.insuranceUpdate,
    targetType: 'Patient',
    targetId: current.name,
    metadata: { changedFields, isSelfPay: input.isSelfPay },
  });

  return { patient: updated, changedFields, noChanges: false };
}

/**
 * Staff update for Patient Clinical Background fields (practitioner, blood group, allergies, history).
 */
export async function updatePatientClinicalByStaff(
  actor: StaffEditActor,
  input: AdminUpdateClinicalParsed,
  deps: AdminEditPatientDeps = createDefaultDeps()
): Promise<AdminPatientEditServiceResult> {
  const current = await loadLivePatientOrThrow(input.patientId, input.expectedModified, deps);

  const changedFields = computeChangedFields([
    [
      'primary_healthcare_practitioner',
      current.primary_healthcare_practitioner,
      input.primaryHealthcarePractitioner,
    ],
    ['blood_group', current.blood_group, input.bloodGroup],
    ['custom_target_weight_kg', current.custom_target_weight_kg, input.targetWeightKg],
    ['custom_primary_goal', current.custom_primary_goal, input.primaryGoal],
    [
      'custom_clinical_condition_tags',
      current.custom_clinical_condition_tags,
      input.clinicalConditionTags,
    ],
    ['allergies', current.allergies, input.allergies],
    ['medical_history', current.medical_history, input.medicalHistory],
    ['medication', current.medication, input.medication],
    ['surgical_history', current.surgical_history, input.surgicalHistory],
    ['tobacco_current_use', current.tobacco_current_use, input.tobaccoCurrentUse],
    ['other_risk_factors', current.other_risk_factors, input.otherRiskFactors],
  ]);

  if (changedFields.length === 0) {
    return { patient: current, changedFields: [], noChanges: true };
  }

  const updated = await deps.patientGateway.updateClinicalProfile({
    patientId: current.name,
    primaryHealthcarePractitioner: input.primaryHealthcarePractitioner,
    bloodGroup: input.bloodGroup,
    targetWeightKg: input.targetWeightKg,
    primaryGoal: input.primaryGoal,
    clinicalConditionTags: input.clinicalConditionTags,
    allergies: input.allergies,
    medicalHistory: input.medicalHistory,
    medications: input.medication,
    surgicalHistory: input.surgicalHistory,
    tobaccoCurrentUse: input.tobaccoCurrentUse,
    otherRiskFactors: input.otherRiskFactors,
  });

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.clinicalUpdate,
    targetType: 'Patient',
    targetId: current.name,
    metadata: { changedFields },
  });

  return { patient: updated, changedFields, noChanges: false };
}

/**
 * Lossless staff update for one of the 5 structured Nutrition & Lifestyle JSON sections.
 * Preserves unknown/assessment-populated keys inside the JSON blob and synchronizes
 * custom_early_hunger_flag whenever eatingBehavior.earlyHunger changes.
 */
export async function updatePatientNutritionSectionByStaff(
  actor: StaffEditActor,
  input: AdminUpdateNutritionSectionParsed,
  deps: AdminEditPatientDeps = createDefaultDeps()
): Promise<AdminPatientEditServiceResult> {
  const current = await loadLivePatientOrThrow(input.patientId, input.expectedModified, deps);
  const erpField = NUTRITION_SECTION_ERPNEXT_FIELD[input.section];
  const existingRecord = parseSectionRecord(current[erpField]);
  const patchRecord = input.data as Record<string, unknown>;
  const mergedRecord = mergeSectionRecord(existingRecord, patchRecord);

  const subKeys = Object.keys(patchRecord);
  const changedSubKeys = computeChangedFields(
    subKeys.map((key) => [`${input.section}.${key}`, existingRecord[key], mergedRecord[key]])
  );

  if (changedSubKeys.length === 0) {
    return { patient: current, changedFields: [], noChanges: true };
  }

  const updatePayload: Parameters<ERPNextPatientGateway['updateClinicalProfile']>[0] = {
    patientId: current.name,
    [input.section]: mergedRecord,
  };

  if (input.section === 'eatingBehavior') {
    const earlyHunger = input.data.earlyHunger;
    if (earlyHunger === 'yes') {
      updatePayload.earlyHungerFlag = true;
    } else if (earlyHunger === 'no') {
      updatePayload.earlyHungerFlag = false;
    }
  }

  const updated = await deps.patientGateway.updateClinicalProfile(updatePayload);

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.nutritionSectionUpdate,
    targetType: 'Patient',
    targetId: current.name,
    metadata: { section: input.section, changedFields: changedSubKeys },
  });

  return { patient: updated, changedFields: changedSubKeys, noChanges: false };
}
