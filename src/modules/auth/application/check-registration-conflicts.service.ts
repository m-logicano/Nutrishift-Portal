import 'server-only';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';
import {
  buildSyntheticPortalEmailCandidates,
  isSyntheticPortalEmail,
} from '@/modules/patients/domain/synthetic-email';
import { normalizePhoneDual } from '@/modules/patients/domain/phone-normalizer';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';

export type RegistrationConflictCode =
  | 'EMAIL_ALREADY_REGISTERED'
  | 'PHONE_ALREADY_REGISTERED'
  | 'EXISTING_CLINIC_EMAIL'
  | 'EXISTING_CLINIC_PHONE'
  | 'EXISTING_CLINIC_PHONE_CLAIMABLE'
  | 'ACCOUNT_DISABLED';

export type RegistrationConflictCheckResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly statusCode: 403 | 409;
      readonly code: RegistrationConflictCode;
      readonly error: string;
    };

export interface RegistrationConflictDeps {
  readonly getUserWithRoles: (identifier: string) => Promise<ERPNextUserWithRoles | null>;
  readonly resolveByIdentifier: (
    identifier: string,
    options?: { skipCache?: boolean }
  ) => Promise<{ customer: CustomerDoc | null; patient: PatientDoc | null }>;
  readonly findPatientsByPhone: (phoneQuery: string | string[]) => Promise<PatientDoc[]>;
}

function createDefaultDeps(): RegistrationConflictDeps {
  return {
    getUserWithRoles: (id) => erpnextUserAdminGateway.getUserWithRoles(id),
    resolveByIdentifier: resolvePatientByIdentifier,
    findPatientsByPhone: (query) => erpnextPatientGateway.findPatientsByPhone(query),
  };
}

function isRecordDisabled(patient: PatientDoc | null, customer: CustomerDoc | null): boolean {
  const patientDisabled = (patient?.status || '').trim().toLowerCase() === 'disabled';
  const customerDisabled = !patient && (customer?.disabled === 1 || customer?.disabled === true);
  return patientDisabled || customerDisabled;
}

/**
 * Pre-registration security & duplicate guard for public self-service signup.
 * Prevents unverified password takeover of reception-created clinic patients (by email or phone),
 * prevents duplicate Customers sharing a phone number, and blocks disabled accounts.
 */
export async function checkRegistrationConflicts(
  input: {
    readonly email?: string;
    readonly phone: string;
    readonly locale: AuthCopyLocale;
  },
  deps: RegistrationConflictDeps = createDefaultDeps()
): Promise<RegistrationConflictCheckResult> {
  const copy = getAuthCopy(input.locale);
  const cleanEmail = (input.email || '').trim().toLowerCase();
  const hasRealEmail = Boolean(cleanEmail) && !isSyntheticPortalEmail(cleanEmail);
  const syntheticCandidates = buildSyntheticPortalEmailCandidates(input.phone);

  // 1. Check Frappe User existence for real email & all synthetic phone email formats
  const userIdsToCheck = Array.from(
    new Set([...(hasRealEmail ? [cleanEmail] : []), ...syntheticCandidates])
  );
  const existingUsers = await Promise.all(
    userIdsToCheck.map((id) => deps.getUserWithRoles(id))
  );
  for (let i = 0; i < existingUsers.length; i++) {
    const user = existingUsers[i];
    if (!user) continue;
    if (!user.enabled) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ACCOUNT_DISABLED',
        error: copy.errors.accountDisabled,
      };
    }
    const matchedId = userIdsToCheck[i] || '';
    const isSynthetic = isSyntheticPortalEmail(matchedId);
    return {
      ok: false,
      statusCode: 409,
      code: isSynthetic ? 'PHONE_ALREADY_REGISTERED' : 'EMAIL_ALREADY_REGISTERED',
      error: isSynthetic ? copy.errors.phoneAlreadyRegistered : copy.errors.emailAlreadyRegistered,
    };
  }

  // 2. Check existing ERPNext clinic records by real email (prevents unverified takeover)
  if (hasRealEmail) {
    const byEmail = await deps.resolveByIdentifier(cleanEmail, { skipCache: true });
    if (byEmail.patient || byEmail.customer) {
      if (isRecordDisabled(byEmail.patient, byEmail.customer)) {
        return {
          ok: false,
          statusCode: 403,
          code: 'ACCOUNT_DISABLED',
          error: copy.errors.accountDisabled,
        };
      }
      return {
        ok: false,
        statusCode: 409,
        code: 'EXISTING_CLINIC_EMAIL',
        error: copy.errors.existingClinicEmail,
      };
    }
  }

  // 3. Check existing ERPNext clinic records by normalized phone (prevents duplicates & takeover)
  const dual = normalizePhoneDual(input.phone);
  const [byPhone, patientsByDual] = await Promise.all([
    deps.resolveByIdentifier(dual.e164 || input.phone, { skipCache: true }),
    deps.findPatientsByPhone([dual.e164, dual.rawLocal, dual.digitsOnly]),
  ]);

  const matchedPatient = byPhone.patient || patientsByDual[0] || null;
  const matchedCustomer = byPhone.customer;

  if (matchedPatient || matchedCustomer) {
    if (isRecordDisabled(matchedPatient, matchedCustomer)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ACCOUNT_DISABLED',
        error: copy.errors.accountDisabled,
      };
    }

    // If that clinic record already has a Frappe User under its email, guide them to Sign In
    const existingEmail = (matchedPatient?.email || matchedCustomer?.email_id || '')
      .trim()
      .toLowerCase();
    if (existingEmail) {
      const linkedUser = await deps.getUserWithRoles(existingEmail);
      if (linkedUser) {
        if (!linkedUser.enabled) {
          return {
            ok: false,
            statusCode: 403,
            code: 'ACCOUNT_DISABLED',
            error: copy.errors.accountDisabled,
          };
        }
        return {
          ok: false,
          statusCode: 409,
          code: 'PHONE_ALREADY_REGISTERED',
          error: copy.errors.phoneAlreadyRegistered,
        };
      }
    }

    const activePhonePatients = (patientsByDual || []).filter(
      (p) => (p.status || 'Active').trim().toLowerCase() !== 'disabled'
    );
    const isSingleClaimableWalkIn =
      (activePhonePatients.length === 1 || (activePhonePatients.length === 0 && Boolean(matchedPatient)));

    if (isSingleClaimableWalkIn && activePhonePatients.length <= 1) {
      return {
        ok: false,
        statusCode: 409,
        code: 'EXISTING_CLINIC_PHONE_CLAIMABLE',
        error: copy.otp.activateDescription,
      };
    }

    return {
      ok: false,
      statusCode: 409,
      code: 'EXISTING_CLINIC_PHONE',
      error: copy.errors.existingClinicPhone,
    };
  }

  return { ok: true };
}
