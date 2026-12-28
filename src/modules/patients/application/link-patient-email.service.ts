import 'server-only';
import { PATIENT_EDIT_CONFIG } from '@/config/patient-profile';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { resolveCustomerTerritory } from '@/config/auth';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';
import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { recordSecurityAuditEvent } from '@/modules/auth/application/security-audit.service';
import { isStaffPortalConflict } from '@/modules/auth/domain/portal-user-safety';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';
import {
  erpnextPatientGateway,
  type ERPNextPatientGateway,
} from '../infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '../infrastructure/erpnext-customer.gateway';
import { isSyntheticPortalEmail } from '../domain/synthetic-email';
import {
  PatientEditConflictError,
  PatientNotFoundError,
  PatientStatusForbiddenError,
  type StaffEditActor,
} from '../domain/patient-edit.errors';

export type LinkPatientEmailConflict =
  | {
      readonly kind: 'staff_email';
      readonly email: string;
    }
  | {
      readonly kind: 'other_patient';
      readonly email: string;
      readonly conflictPatientId: string;
      readonly conflictPatientName: string;
    }
  | {
      readonly kind: 'orphan_customer';
      readonly email: string;
      readonly conflictCustomerId: string;
      readonly conflictCustomerName: string;
    };

export type LinkPatientEmailResult =
  | {
      readonly ok: true;
      readonly noChanges: boolean;
      readonly patientId: string;
      readonly customerId: string;
      readonly oldEmail: string | null;
      readonly newEmail: string;
      readonly preservedPrimaryCustomerEmail: boolean;
      readonly frappeUserMigrated: boolean;
      readonly frappeUserMigrationWarning?: string;
    }
  | {
      readonly ok: false;
      readonly code:
        | 'INVALID_SYNTHETIC_TARGET'
        | 'STAFF_EMAIL_CONFLICT'
        | 'EMAIL_OWNED_BY_OTHER_PATIENT'
        | 'EMAIL_OWNED_BY_ORPHAN_CUSTOMER';
      readonly error: string;
      readonly conflict?: LinkPatientEmailConflict;
    };

export interface LinkPatientEmailInput {
  readonly patientId: string;
  readonly newEmail: string;
  readonly expectedModified?: string;
  readonly locale?: 'ar' | 'en';
}

export interface LinkPatientEmailDeps {
  readonly patientGateway: Pick<
    ERPNextPatientGateway,
    | 'findPatientByCode'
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
    'getUserWithRoles' | 'renameFrappeUser'
  >;
  readonly logAuditFn: (entry: AuditEntry) => Promise<void>;
  readonly recordSecurityAudit: (
    eventType: string,
    actorEmail: string,
    details: Record<string, unknown>,
    targetId?: string
  ) => Promise<void>;
}

function createDefaultDeps(): LinkPatientEmailDeps {
  return {
    patientGateway: erpnextPatientGateway,
    customerGateway: new ERPNextCustomerGateway(),
    userGateway: erpnextUserAdminGateway,
    logAuditFn: logAudit,
    recordSecurityAudit: recordSecurityAuditEvent,
  };
}

function canManageEmailLinks(staffRole: string): boolean {
  return (STAFF_ROLE_GROUPS.clinicManagement as readonly string[]).includes(staffRole);
}

function shouldUpdateCustomerEmail(
  customer: CustomerDoc,
  patient: PatientDoc,
  siblings: readonly PatientDoc[]
): boolean {
  const existingEmail = (customer.email_id || '').trim().toLowerCase();
  if (!existingEmail || isSyntheticPortalEmail(existingEmail)) {
    return true;
  }
  if (siblings.length <= 1) {
    return true;
  }
  return (patient.custom_family_role || '').trim() === 'Primary Account Holder';
}

async function resolveOrCreateCustomer(
  patient: PatientDoc,
  cleanEmail: string,
  deps: LinkPatientEmailDeps
): Promise<CustomerDoc> {
  if (patient.customer?.trim()) {
    const existing = await deps.customerGateway.getCustomerById(patient.customer, {
      skipCache: true,
    });
    if (existing) return existing;
  }

  return deps.customerGateway.createCustomer({
    customer_name: patient.patient_name || cleanEmail.split('@')[0] || cleanEmail,
    email_id: cleanEmail,
    mobile_no: patient.mobile || undefined,
    territory: resolveCustomerTerritory(patient.country || undefined),
  });
}

async function detectTargetEmailConflict(
  patient: PatientDoc,
  cleanNewEmail: string,
  locale: 'ar' | 'en',
  deps: LinkPatientEmailDeps
): Promise<{
  conflictResult: Extract<LinkPatientEmailResult, { ok: false }> | null;
  existingTargetUser: ERPNextUserWithRoles | null;
}> {
  const [existingEmailPatients, existingTargetUser, existingTargetCustomer] = await Promise.all([
    deps.patientGateway.findPatientsByEmail(cleanNewEmail),
    deps.userGateway.getUserWithRoles(cleanNewEmail),
    deps.customerGateway.findCustomerByIdentifier(cleanNewEmail, { skipCache: true }),
  ]);

  if (existingTargetUser && isStaffPortalConflict(existingTargetUser)) {
    return {
      existingTargetUser,
      conflictResult: {
        ok: false,
        code: 'STAFF_EMAIL_CONFLICT',
        error:
          locale === 'en'
            ? `Email [${cleanNewEmail}] belongs to a staff account and cannot be assigned to a patient.`
            : `البريد [${cleanNewEmail}] مسجل كحساب موظف ولا يمكن ربطه بملف مريض.`,
        conflict: { kind: 'staff_email', email: cleanNewEmail },
      },
    };
  }

  const otherPatient = (existingEmailPatients || []).find((p) => p.name !== patient.name);
  if (otherPatient) {
    const otherName = otherPatient.patient_name || otherPatient.name;
    return {
      existingTargetUser,
      conflictResult: {
        ok: false,
        code: 'EMAIL_OWNED_BY_OTHER_PATIENT',
        error:
          locale === 'en'
            ? `Email [${cleanNewEmail}] already belongs to another patient (${otherName} — ${otherPatient.name}). Merge the duplicate accounts instead.`
            : `البريد [${cleanNewEmail}] مستخدم بالفعل لملف مريض آخر (${otherName} — ${otherPatient.name}). استخدم أداة دمج الحسابات لدمج الملفين.`,
        conflict: {
          kind: 'other_patient',
          email: cleanNewEmail,
          conflictPatientId: otherPatient.name,
          conflictPatientName: otherName,
        },
      },
    };
  }

  const currentCustomerId = (patient.customer || '').trim();
  if (existingTargetCustomer && existingTargetCustomer.name !== currentCustomerId) {
    const attachedPatients = await deps.patientGateway.findPatientsByCustomer(
      existingTargetCustomer.name
    );
    const attachedOther = attachedPatients.find((p) => p.name !== patient.name);
    if (attachedOther) {
      const otherName = attachedOther.patient_name || attachedOther.name;
      return {
        existingTargetUser,
        conflictResult: {
          ok: false,
          code: 'EMAIL_OWNED_BY_OTHER_PATIENT',
          error:
            locale === 'en'
              ? `Email [${cleanNewEmail}] belongs to another patient account (${otherName} — ${attachedOther.name}). Merge the duplicate accounts instead.`
              : `البريد [${cleanNewEmail}] مرتبط بالفعل بملف مريض آخر (${otherName} — ${attachedOther.name}). استخدم أداة دمج الحسابات.`,
          conflict: {
            kind: 'other_patient',
            email: cleanNewEmail,
            conflictPatientId: attachedOther.name,
            conflictPatientName: otherName,
          },
        },
      };
    }

    const custName = existingTargetCustomer.customer_name || existingTargetCustomer.name;
    return {
      existingTargetUser,
      conflictResult: {
        ok: false,
        code: 'EMAIL_OWNED_BY_ORPHAN_CUSTOMER',
        error:
          locale === 'en'
            ? `Email [${cleanNewEmail}] already signed in as an unlinked portal account (${custName} — ${existingTargetCustomer.name}). Merge/absorb that lead into this patient to link Google Login.`
            : `البريد [${cleanNewEmail}] سجّل دخولاً مسبقاً كحساب عميل غير مربوط (${custName} — ${existingTargetCustomer.name}). استخدم دمج الحسابات لضمّه وربط دخول Google بهذا المريض.`,
        conflict: {
          kind: 'orphan_customer',
          email: cleanNewEmail,
          conflictCustomerId: existingTargetCustomer.name,
          conflictCustomerName: custName,
        },
      },
    };
  }

  return { conflictResult: null, existingTargetUser };
}

/**
 * Replaces or assigns a real email (e.g., Gmail for passwordless Google OAuth login) on an
 * existing Patient record. Restricted to `admin` and `clinic_manager`.
 * Protects staff emails, preserves shared family Customer emails, detects orphan Lead or
 * duplicate Patient conflicts, and migrates any existing synthetic Frappe User so Phone+Password
 * credentials keep working seamlessly alongside Google Login.
 */
export async function linkPatientEmailByStaff(
  actor: StaffEditActor,
  input: LinkPatientEmailInput,
  deps: LinkPatientEmailDeps = createDefaultDeps()
): Promise<LinkPatientEmailResult> {
  if (!canManageEmailLinks(actor.staffRole)) {
    throw new PatientStatusForbiddenError(actor.staffRole);
  }

  const locale = input.locale ?? 'ar';
  const cleanId = input.patientId.trim();
  const cleanNewEmail = input.newEmail.trim().toLowerCase();

  if (isSyntheticPortalEmail(cleanNewEmail)) {
    return {
      ok: false,
      code: 'INVALID_SYNTHETIC_TARGET',
      error:
        locale === 'en'
          ? 'Please enter a real email address (e.g. Gmail) instead of a temporary portal address.'
          : 'يرجى إدخال بريد إلكتروني حقيقي (مثل Gmail) بدلاً من البريد التلقائي المؤقت.',
    };
  }

  const patient = await deps.patientGateway.findPatientByCode(cleanId, { skipCache: true });
  if (!patient) {
    throw new PatientNotFoundError(cleanId);
  }
  if (input.expectedModified && patient.modified && patient.modified.trim() !== input.expectedModified.trim()) {
    throw new PatientEditConflictError(patient.name);
  }

  const oldEmail = (patient.email || '').trim().toLowerCase() || null;
  if (oldEmail === cleanNewEmail) {
    return {
      ok: true,
      noChanges: true,
      patientId: patient.name,
      customerId: patient.customer || '',
      oldEmail,
      newEmail: cleanNewEmail,
      preservedPrimaryCustomerEmail: false,
      frappeUserMigrated: false,
    };
  }

  const { conflictResult, existingTargetUser } = await detectTargetEmailConflict(
    patient,
    cleanNewEmail,
    locale,
    deps
  );
  if (conflictResult) {
    return conflictResult;
  }

  const customer = await resolveOrCreateCustomer(patient, cleanNewEmail, deps);
  await deps.patientGateway.updatePatientEmailAndCustomer(patient.name, cleanNewEmail, customer.name);

  const siblings = await deps.patientGateway.findPatientsByCustomer(customer.name);
  let preservedPrimaryCustomerEmail = true;
  if (shouldUpdateCustomerEmail(customer, patient, siblings)) {
    if ((customer.email_id || '').trim().toLowerCase() !== cleanNewEmail) {
      await deps.customerGateway.updateCustomerEmail(customer.name, cleanNewEmail);
    }
    preservedPrimaryCustomerEmail = false;
  }

  let frappeUserMigrated = false;
  let frappeUserMigrationWarning: string | undefined;
  if (oldEmail && !existingTargetUser) {
    const oldUser = await deps.userGateway.getUserWithRoles(oldEmail);
    if (oldUser && !isStaffPortalConflict(oldUser)) {
      try {
        await deps.userGateway.renameFrappeUser(oldUser.name || oldEmail, cleanNewEmail);
        frappeUserMigrated = true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[linkPatientEmailByStaff] Frappe User rename failed (Google login still active):', {
          patientId: patient.name,
          error: msg,
        });
        frappeUserMigrationWarning = msg;
      }
    }
  }

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.emailLink,
    targetType: 'Patient',
    targetId: patient.name,
    metadata: {
      replacedSyntheticEmail: isSyntheticPortalEmail(oldEmail),
      preservedPrimaryCustomerEmail,
      frappeUserMigrated,
    },
  });
  await deps.recordSecurityAudit(
    'patient_email_linked',
    actor.email,
    {
      patientId: patient.name,
      customerId: customer.name,
      replacedSyntheticEmail: isSyntheticPortalEmail(oldEmail),
      frappeUserMigrated,
    },
    patient.name
  );

  return {
    ok: true,
    noChanges: false,
    patientId: patient.name,
    customerId: customer.name,
    oldEmail,
    newEmail: cleanNewEmail,
    preservedPrimaryCustomerEmail,
    frappeUserMigrated,
    frappeUserMigrationWarning,
  };
}
