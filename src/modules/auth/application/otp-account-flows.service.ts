import 'server-only';
import { AUTH_CONFIG, resolveCustomerTerritory, type OtpPurpose } from '@/config/auth';
import { STAFF_DIRECTORY_CONFIG } from '@/config/staff-management';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { evaluatePasswordStrength } from '@/lib/auth/password-strength';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';
import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { isStaffPortalConflict } from '../domain/portal-user-safety';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '../infrastructure/erpnext-user-admin.gateway';
import { setPortalAccountRevocationState } from '../infrastructure/portal-revocation.repo';
import { recordSecurityAuditEvent } from './security-audit.service';
import {
  verifyAndConsumeWhatsAppOtp,
  type VerifyOtpResult,
} from './whatsapp-otp.service';
import { normalizePhoneDual } from '@/modules/patients/domain/phone-normalizer';
import {
  buildSyntheticPortalEmail,
  buildSyntheticPortalEmailCandidates,
  isSyntheticPortalEmail,
} from '@/modules/patients/domain/synthetic-email';
import {
  erpnextPatientGateway,
  type ERPNextPatientGateway,
} from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '@/modules/patients/infrastructure/erpnext-customer.gateway';
import {
  erpnextPatientMergeGateway,
  type ERPNextPatientMergeGateway,
} from '@/modules/patients/infrastructure/erpnext-patient-merge.gateway';
import {
  transferLocalPatientRecordsInTransaction,
  type TransferLocalRecordsInput,
} from '@/modules/patients/infrastructure/patient-merge-local.repo';

export type PhoneClinicLookupState =
  | { readonly kind: 'none' }
  | { readonly kind: 'disabled' }
  | { readonly kind: 'multiple_family'; readonly count: number }
  | { readonly kind: 'single'; readonly patient: PatientDoc };

export interface OtpAccountFlowsDeps {
  readonly verifyOtp: (input: {
    readonly phone: string;
    readonly code: string;
    readonly purpose: OtpPurpose;
    readonly locale: AuthCopyLocale;
    readonly expectedActorBinding?: string | null;
  }) => Promise<VerifyOtpResult>;
  readonly patientGateway: Pick<
    ERPNextPatientGateway,
    | 'findPatientsByPhone'
    | 'findPatientsByEmail'
    | 'findPatientsByCustomer'
    | 'updatePatientEmailAndCustomer'
  >;
  readonly customerGateway: Pick<
    ERPNextCustomerGateway,
    'getCustomerById' | 'findCustomerByIdentifier' | 'createCustomer' | 'updateCustomerEmail'
  >;
  readonly userGateway: Pick<
    typeof erpnextUserAdminGateway,
    'getUserWithRoles' | 'createFrappeUser' | 'updateFrappeUser' | 'renameFrappeUser'
  >;
  readonly mergeGateway: Pick<ERPNextPatientMergeGateway, 'mergeOrArchiveCustomer'>;
  readonly transferLocalRecords: (input: TransferLocalRecordsInput) => Promise<unknown>;
  readonly resolveByIdentifier: (
    identifier: string,
    options?: { skipCache?: boolean }
  ) => Promise<{ customer: CustomerDoc | null; patient: PatientDoc | null }>;
  readonly setPortalRevocation: (identifiers: readonly string[], revoked: boolean) => Promise<void>;
  readonly logAuditFn: (entry: AuditEntry) => Promise<void>;
  readonly recordSecurityAudit: (
    eventType: string,
    actorEmail: string,
    details: Record<string, unknown>,
    targetId?: string
  ) => Promise<void>;
}

function createDefaultDeps(): OtpAccountFlowsDeps {
  return {
    verifyOtp: (input) => verifyAndConsumeWhatsAppOtp(input),
    patientGateway: erpnextPatientGateway,
    customerGateway: new ERPNextCustomerGateway(),
    userGateway: erpnextUserAdminGateway,
    mergeGateway: erpnextPatientMergeGateway,
    transferLocalRecords: transferLocalPatientRecordsInTransaction,
    resolveByIdentifier: resolvePatientByIdentifier,
    setPortalRevocation: setPortalAccountRevocationState,
    logAuditFn: logAudit,
    recordSecurityAudit: recordSecurityAuditEvent,
  };
}

/**
 * Resolves clinic Patients matching a normalized phone number and classifies whether
 * self-service OTP claiming is safe (`single` active patient only; `multiple_family` blocked).
 */
export async function resolveClinicPatientsByPhoneForOtp(
  phone: string,
  patientGateway: Pick<ERPNextPatientGateway, 'findPatientsByPhone'> = erpnextPatientGateway
): Promise<PhoneClinicLookupState> {
  const dual = normalizePhoneDual(phone);
  if (!dual.e164 || dual.digitsOnly.length < 8) {
    return { kind: 'none' };
  }

  const candidates = await patientGateway.findPatientsByPhone([
    dual.e164,
    dual.rawLocal,
    dual.digitsOnly,
  ]);
  if (!candidates || candidates.length === 0) {
    return { kind: 'none' };
  }

  const activePatients = candidates.filter(
    (p) => (p.status || 'Active').trim().toLowerCase() !== 'disabled'
  );
  if (activePatients.length === 0) {
    return { kind: 'disabled' };
  }
  if (activePatients.length > 1) {
    return { kind: 'multiple_family', count: activePatients.length };
  }
  return { kind: 'single', patient: activePatients[0]! };
}

async function resolveFrappePortalUserForPhone(
  phone: string,
  deps: Pick<OtpAccountFlowsDeps, 'resolveByIdentifier' | 'userGateway'>
): Promise<ERPNextUserWithRoles | null> {
  const dual = normalizePhoneDual(phone);
  const { patient, customer } = await deps.resolveByIdentifier(dual.e164 || phone, {
    skipCache: true,
  });

  const emailCandidates = Array.from(
    new Set(
      [
        patient?.email?.trim().toLowerCase(),
        customer?.email_id?.trim().toLowerCase(),
        ...buildSyntheticPortalEmailCandidates(phone),
      ].filter((e): e is string => Boolean(e))
    )
  );

  for (const candidateEmail of emailCandidates) {
    const erpUser = await deps.userGateway.getUserWithRoles(candidateEmail);
    if (erpUser) {
      return erpUser;
    }
  }
  return null;
}

export type OtpSendEligibilityResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly statusCode: 400 | 403 | 404 | 409; readonly error: string };

/**
 * Validates whether a phone number is eligible to receive a WhatsApp OTP for the given purpose
 * without exposing any PHI.
 */
export async function checkOtpSendEligibility(
  input: {
    readonly phone: string;
    readonly purpose: OtpPurpose;
    readonly locale: AuthCopyLocale;
    readonly sessionEmail?: string | null;
  },
  deps: Pick<
    OtpAccountFlowsDeps,
    'patientGateway' | 'resolveByIdentifier' | 'userGateway'
  > = createDefaultDeps()
): Promise<OtpSendEligibilityResult> {
  const copy = getAuthCopy(input.locale);

  if (input.purpose === 'claim_medical_file') {
    if (!input.sessionEmail?.trim()) {
      return { ok: false, statusCode: 403, error: copy.otp.errors.notClaimableGeneric };
    }
    const lookup = await resolveClinicPatientsByPhoneForOtp(input.phone, deps.patientGateway);
    if (lookup.kind === 'multiple_family') {
      return { ok: false, statusCode: 409, error: copy.otp.errors.notClaimableFamily };
    }
    if (lookup.kind === 'disabled') {
      return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
    }
    if (lookup.kind !== 'single') {
      return { ok: false, statusCode: 404, error: copy.otp.errors.notClaimableGeneric };
    }
    return { ok: true };
  }

  if (input.purpose === 'activate_clinic_phone') {
    const lookup = await resolveClinicPatientsByPhoneForOtp(input.phone, deps.patientGateway);
    if (lookup.kind === 'multiple_family') {
      return { ok: false, statusCode: 409, error: copy.otp.errors.notClaimableFamily };
    }
    if (lookup.kind === 'disabled') {
      return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
    }
    if (lookup.kind !== 'single') {
      return { ok: false, statusCode: 404, error: copy.otp.errors.notClaimableGeneric };
    }
    const existingUser = await resolveFrappePortalUserForPhone(input.phone, deps);
    if (existingUser) {
      if (!existingUser.enabled) {
        return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
      }
      return { ok: false, statusCode: 409, error: copy.errors.phoneAlreadyRegistered };
    }
    return { ok: true };
  }

  // purpose === 'reset_password_phone'
  const erpUser = await resolveFrappePortalUserForPhone(input.phone, deps);
  if (!erpUser || isStaffPortalConflict(erpUser)) {
    return { ok: false, statusCode: 404, error: copy.otp.errors.accountNotFoundForReset };
  }
  if (!erpUser.enabled) {
    return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
  }
  return { ok: true };
}

export type ClaimMedicalFileOtpResult =
  | {
      readonly ok: true;
      readonly patientId: string;
      readonly customerId: string;
      readonly linkedEmail: string;
      readonly previousEmail: string | null;
    }
  | { readonly ok: false; readonly statusCode: number; readonly error: string };

/**
 * Flow A: Verifies WhatsApp OTP for a logged-in Lead (e.g., Google Sign-In) and links their
 * verified session email to their unique existing clinic Patient chart while absorbing any
 * orphan Lead Customer record.
 */
export async function claimMedicalFileWithOtp(
  input: {
    readonly sessionEmail: string;
    readonly sessionCustomerId?: string | null;
    readonly phone: string;
    readonly code: string;
    readonly locale: AuthCopyLocale;
  },
  deps: OtpAccountFlowsDeps = createDefaultDeps()
): Promise<ClaimMedicalFileOtpResult> {
  const copy = getAuthCopy(input.locale);
  const cleanEmail = input.sessionEmail.trim().toLowerCase();

  const verified = await deps.verifyOtp({
    phone: input.phone,
    code: input.code,
    purpose: 'claim_medical_file',
    locale: input.locale,
    expectedActorBinding: cleanEmail,
  });
  if (!verified.ok) {
    return { ok: false, statusCode: verified.statusCode, error: verified.error };
  }

  const lookup = await resolveClinicPatientsByPhoneForOtp(verified.normalizedPhone, deps.patientGateway);
  if (lookup.kind === 'multiple_family') {
    return { ok: false, statusCode: 409, error: copy.otp.errors.notClaimableFamily };
  }
  if (lookup.kind === 'disabled') {
    return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
  }
  if (lookup.kind !== 'single') {
    return { ok: false, statusCode: 404, error: copy.otp.errors.notClaimableGeneric };
  }

  const patient = lookup.patient;
  const previousEmail = (patient.email || '').trim().toLowerCase() || null;

  // Guard against touching staff accounts or hijacking an email owned by another patient
  const [sessionUser, prevUser, emailOwners] = await Promise.all([
    deps.userGateway.getUserWithRoles(cleanEmail),
    previousEmail && previousEmail !== cleanEmail
      ? deps.userGateway.getUserWithRoles(previousEmail)
      : Promise.resolve(null),
    deps.patientGateway.findPatientsByEmail(cleanEmail),
  ]);
  if (
    (sessionUser && isStaffPortalConflict(sessionUser)) ||
    (prevUser && isStaffPortalConflict(prevUser))
  ) {
    return { ok: false, statusCode: 403, error: copy.otp.errors.notClaimableGeneric };
  }
  if (emailOwners.some((p) => p.name !== patient.name)) {
    return { ok: false, statusCode: 409, error: copy.otp.errors.notClaimableGeneric };
  }

  // Resolve or create patient's Customer
  let targetCustomer = patient.customer?.trim()
    ? await deps.customerGateway.getCustomerById(patient.customer, { skipCache: true })
    : null;
  if (!targetCustomer) {
    targetCustomer = await deps.customerGateway.createCustomer({
      customer_name: patient.patient_name || cleanEmail.split('@')[0] || cleanEmail,
      email_id: cleanEmail,
      mobile_no: patient.mobile || verified.normalizedPhone,
      territory: resolveCustomerTerritory(patient.country || undefined),
    });
  }

  // Absorb orphan Lead Customer if the logged-in Google/Portal user had one
  const orphanCandidate =
    (input.sessionCustomerId?.trim() && input.sessionCustomerId.trim() !== targetCustomer.name
      ? await deps.customerGateway.getCustomerById(input.sessionCustomerId.trim(), { skipCache: true })
      : null) ||
    (await deps.customerGateway.findCustomerByIdentifier(cleanEmail, { skipCache: true }));

  if (orphanCandidate && orphanCandidate.name !== targetCustomer.name) {
    const attachedToOrphan = await deps.patientGateway.findPatientsByCustomer(orphanCandidate.name);
    if (attachedToOrphan.length === 0) {
      await deps.transferLocalRecords({
        sourcePatientId: null,
        targetPatientId: patient.name,
        sourceCustomerId: orphanCandidate.name,
        targetCustomerId: targetCustomer.name,
      });
      await deps.mergeGateway.mergeOrArchiveCustomer(orphanCandidate.name, targetCustomer.name);
    }
  }

  // Bind verified session email onto clinic Patient (and Customer if not shared family dependent)
  await deps.patientGateway.updatePatientEmailAndCustomer(patient.name, cleanEmail, targetCustomer.name);
  const siblings = await deps.patientGateway.findPatientsByCustomer(targetCustomer.name);
  const custEmail = (targetCustomer.email_id || '').trim().toLowerCase();
  const isPrimaryOrSolo =
    !custEmail ||
    isSyntheticPortalEmail(custEmail) ||
    siblings.length <= 1 ||
    (patient.custom_family_role || '').trim() === 'Primary Account Holder';
  if (isPrimaryOrSolo && custEmail !== cleanEmail) {
    await deps.customerGateway.updateCustomerEmail(targetCustomer.name, cleanEmail);
  }

  // Migrate synthetic Frappe User if the clinic patient previously had Phone+Password credentials
  if (previousEmail && previousEmail !== cleanEmail && prevUser && !sessionUser) {
    try {
      await deps.userGateway.renameFrappeUser(prevUser.name || previousEmail, cleanEmail);
    } catch (err) {
      console.warn('[claimMedicalFileWithOtp] Frappe User rename warning:', err);
    }
  }

  await deps.setPortalRevocation([patient.name, targetCustomer.name, cleanEmail], false);
  await deps.logAuditFn({
    actor: cleanEmail,
    actorRole: 'patient_otp',
    action: 'patient.self_service_otp_claim',
    targetType: 'Patient',
    targetId: patient.name,
    metadata: {
      replacedSyntheticEmail: isSyntheticPortalEmail(previousEmail),
      absorbedOrphanCustomer: Boolean(orphanCandidate && orphanCandidate.name !== targetCustomer.name),
    },
  });
  await deps.recordSecurityAudit(
    'self_service_otp_claim',
    cleanEmail,
    { patientId: patient.name, customerId: targetCustomer.name },
    patient.name
  );

  return {
    ok: true,
    patientId: patient.name,
    customerId: targetCustomer.name,
    linkedEmail: cleanEmail,
    previousEmail,
  };
}

export type ActivateWalkInOtpResult =
  | {
      readonly ok: true;
      readonly loginEmail: string;
      readonly patientId: string;
      readonly customerId: string;
    }
  | { readonly ok: false; readonly statusCode: number; readonly error: string };

/**
 * Flow B: Verifies WhatsApp OTP during Phone+Password signup when a single clinic walk-in
 * Patient already exists for that phone, creating their Frappe Website User login directly
 * on their existing clinic chart.
 */
export async function activateWalkInPatientWithOtp(
  input: {
    readonly phone: string;
    readonly code: string;
    readonly password: string;
    readonly email?: string;
    readonly locale: AuthCopyLocale;
  },
  deps: OtpAccountFlowsDeps = createDefaultDeps()
): Promise<ActivateWalkInOtpResult> {
  const copy = getAuthCopy(input.locale);
  const optionalRealEmail = (input.email || '').trim().toLowerCase();

  // Validate password strength before consuming OTP so users don't lose their code on weak password
  const strength = evaluatePasswordStrength(input.password, {
    email: optionalRealEmail || undefined,
  });
  if (!strength.isAcceptable) {
    return { ok: false, statusCode: 400, error: copy.passwordStrength.weakRejectWarning };
  }

  const verified = await deps.verifyOtp({
    phone: input.phone,
    code: input.code,
    purpose: 'activate_clinic_phone',
    locale: input.locale,
  });
  if (!verified.ok) {
    return { ok: false, statusCode: verified.statusCode, error: verified.error };
  }

  const lookup = await resolveClinicPatientsByPhoneForOtp(verified.normalizedPhone, deps.patientGateway);
  if (lookup.kind === 'multiple_family') {
    return { ok: false, statusCode: 409, error: copy.otp.errors.notClaimableFamily };
  }
  if (lookup.kind === 'disabled') {
    return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
  }
  if (lookup.kind !== 'single') {
    return { ok: false, statusCode: 404, error: copy.otp.errors.notClaimableGeneric };
  }

  const patient = lookup.patient;
  const existingPhoneUser = await resolveFrappePortalUserForPhone(verified.normalizedPhone, deps);
  if (existingPhoneUser) {
    if (!existingPhoneUser.enabled) {
      return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
    }
    return { ok: false, statusCode: 409, error: copy.errors.phoneAlreadyRegistered };
  }

  // Decide login email: use optional real email if provided & free, otherwise existing patient email / canonical synthetic
  let loginEmail =
    (patient.email || '').trim().toLowerCase() || buildSyntheticPortalEmail(verified.normalizedPhone);
  let shouldUpdatePatientEmail = !patient.email?.trim();

  if (optionalRealEmail && !isSyntheticPortalEmail(optionalRealEmail) && optionalRealEmail !== loginEmail) {
    const [targetUser, emailPatients, emailCustomer] = await Promise.all([
      deps.userGateway.getUserWithRoles(optionalRealEmail),
      deps.patientGateway.findPatientsByEmail(optionalRealEmail),
      deps.customerGateway.findCustomerByIdentifier(optionalRealEmail, { skipCache: true }),
    ]);
    const emailTakenByOther =
      Boolean(targetUser) ||
      emailPatients.some((p) => p.name !== patient.name) ||
      (Boolean(emailCustomer) && emailCustomer?.name !== (patient.customer || '').trim());
    if (emailTakenByOther) {
      return { ok: false, statusCode: 409, error: copy.errors.emailAlreadyRegistered };
    }
    loginEmail = optionalRealEmail;
    shouldUpdatePatientEmail = true;
  }

  const existingEmailUser = await deps.userGateway.getUserWithRoles(loginEmail);
  if (existingEmailUser) {
    if (isStaffPortalConflict(existingEmailUser) || !existingEmailUser.enabled) {
      return { ok: false, statusCode: 403, error: copy.otp.errors.notClaimableGeneric };
    }
    return { ok: false, statusCode: 409, error: copy.errors.emailAlreadyRegistered };
  }

  await deps.userGateway.createFrappeUser({
    email: loginEmail,
    fullName: patient.patient_name || loginEmail.split('@')[0] || loginEmail,
    password: input.password,
    userType: STAFF_DIRECTORY_CONFIG.websiteUserType,
    roles: [AUTH_CONFIG.erpnext.defaultUserRole],
    mobileNo: verified.normalizedPhone,
  });

  if (shouldUpdatePatientEmail) {
    await deps.patientGateway.updatePatientEmailAndCustomer(
      patient.name,
      loginEmail,
      patient.customer || undefined
    );
    if (patient.customer?.trim()) {
      const cust = await deps.customerGateway.getCustomerById(patient.customer, { skipCache: true });
      const siblings = await deps.patientGateway.findPatientsByCustomer(patient.customer);
      const custEmail = (cust?.email_id || '').trim().toLowerCase();
      if (
        cust &&
        (!custEmail ||
          isSyntheticPortalEmail(custEmail) ||
          siblings.length <= 1 ||
          (patient.custom_family_role || '').trim() === 'Primary Account Holder')
      ) {
        await deps.customerGateway.updateCustomerEmail(cust.name, loginEmail);
      }
    }
  }

  await deps.setPortalRevocation([patient.name, loginEmail], false);
  await deps.recordSecurityAudit(
    'self_service_otp_activate',
    loginEmail,
    { patientId: patient.name, customerId: patient.customer || null },
    patient.name
  );

  return {
    ok: true,
    loginEmail,
    patientId: patient.name,
    customerId: patient.customer || '',
  };
}

export type ResetPasswordOtpResult =
  | { readonly ok: true; readonly loginEmail: string }
  | { readonly ok: false; readonly statusCode: number; readonly error: string };

/**
 * Flow C: Verifies WhatsApp OTP and updates the password of an existing non-staff Frappe
 * Website User linked to that phone number.
 */
export async function resetPasswordWithWhatsAppOtp(
  input: {
    readonly phone: string;
    readonly code: string;
    readonly newPassword: string;
    readonly locale: AuthCopyLocale;
  },
  deps: OtpAccountFlowsDeps = createDefaultDeps()
): Promise<ResetPasswordOtpResult> {
  const copy = getAuthCopy(input.locale);

  const strength = evaluatePasswordStrength(input.newPassword);
  if (!strength.isAcceptable) {
    return { ok: false, statusCode: 400, error: copy.passwordStrength.weakRejectWarning };
  }

  const verified = await deps.verifyOtp({
    phone: input.phone,
    code: input.code,
    purpose: 'reset_password_phone',
    locale: input.locale,
  });
  if (!verified.ok) {
    return { ok: false, statusCode: verified.statusCode, error: verified.error };
  }

  const erpUser = await resolveFrappePortalUserForPhone(verified.normalizedPhone, deps);
  if (!erpUser || isStaffPortalConflict(erpUser)) {
    return { ok: false, statusCode: 404, error: copy.otp.errors.accountNotFoundForReset };
  }
  if (!erpUser.enabled) {
    return { ok: false, statusCode: 403, error: copy.errors.accountDisabled };
  }

  await deps.userGateway.updateFrappeUser(erpUser.name || erpUser.email, {
    newPassword: input.newPassword,
    ...(erpUser.userType !== STAFF_DIRECTORY_CONFIG.websiteUserType
      ? { userType: STAFF_DIRECTORY_CONFIG.websiteUserType }
      : {}),
  });

  await deps.recordSecurityAudit(
    'self_service_otp_password_reset',
    erpUser.email,
    { targetEmail: erpUser.email },
    erpUser.email
  );

  return { ok: true, loginEmail: erpUser.email };
}
