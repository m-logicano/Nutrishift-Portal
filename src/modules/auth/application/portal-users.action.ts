'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { auth } from '@/auth';
import { formatZodError } from '@/lib/validation/zod-error';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { AUTH_CONFIG, resolveCustomerTerritory } from '@/config/auth';
import {
  USER_PROVISIONING_CONFIG,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';
import {
  buildPortalUserDemotionUpdates,
  isStaffPortalConflict,
} from '../domain/portal-user-safety';
import { setPortalAccountRevocationState } from '../infrastructure/portal-revocation.repo';
import { createERPNextUserWithPassword } from '@/lib/erpnext/services';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '@/modules/patients/infrastructure/erpnext-customer.gateway';
import {
  linkPatientEmailByStaff,
  type LinkPatientEmailConflict,
} from '@/modules/patients/application/link-patient-email.service';
import { requirePermission } from './permission-engine';
import { assertNotImpersonating } from './impersonation.service';
import { recordSecurityAuditEvent } from './security-audit.service';
import { erpnextUserAdminGateway, type ERPNextUserWithRoles } from '../infrastructure/erpnext-user-admin.gateway';
import {
  buildProvisionPortalAccountSchema,
  buildResetStaffPasswordSchema,
  ToggleStaffActiveInputSchema,
  type ProvisionPortalAccountInput,
  type ResetStaffPasswordInput,
  type ToggleStaffActiveInput,
} from '../domain/staff-user-schemas';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';

export interface ProvisionPortalAccountResult {
  readonly email: string;
  readonly fullName: string;
  readonly mode: 'existing_patient' | 'new_customer';
  readonly actionTaken: 'created' | 'password_reset' | 'email_linked';
  readonly patientId?: string;
  readonly customerId?: string;
  readonly preservedPrimaryCustomerEmail?: boolean;
  readonly frappeUserMigrated?: boolean;
}

function shouldUpdateCustomerEmail(
  customer: CustomerDoc,
  patient: PatientDoc,
  siblings: readonly PatientDoc[]
): boolean {
  const existingEmail = (customer.email_id || '').trim().toLowerCase();
  if (!existingEmail || existingEmail.endsWith(USER_PROVISIONING_CONFIG.syntheticEmailDomain)) {
    return true;
  }
  if (siblings.length <= 1) {
    return true;
  }
  return (patient.custom_family_role || '').trim() === 'Primary Account Holder';
}

async function resolveOrCreateCustomerForPatient(
  patient: PatientDoc,
  cleanEmail: string,
  customerGateway: ERPNextCustomerGateway
): Promise<{ customer: CustomerDoc; createdCustomer: boolean }> {
  if (patient.customer?.trim()) {
    const existing = await customerGateway.getCustomerById(patient.customer, { skipCache: true });
    if (existing) {
      return { customer: existing, createdCustomer: false };
    }
  }

  const created = await customerGateway.createCustomer({
    customer_name: patient.patient_name || cleanEmail.split('@')[0] || cleanEmail,
    email_id: cleanEmail,
    mobile_no: patient.mobile || undefined,
    territory: resolveCustomerTerritory(patient.country || undefined),
  });
  return { customer: created, createdCustomer: true };
}

async function syncPatientAndCustomerEmails(
  patient: PatientDoc,
  customer: CustomerDoc,
  cleanEmail: string,
  customerGateway: ERPNextCustomerGateway
): Promise<boolean> {
  await erpnextPatientGateway.updatePatientEmailAndCustomer(
    patient.name,
    cleanEmail,
    customer.name
  );

  const siblings = await erpnextPatientGateway.findPatientsByCustomer(customer.name);
  if (shouldUpdateCustomerEmail(customer, patient, siblings)) {
    if ((customer.email_id || '').trim().toLowerCase() !== cleanEmail) {
      await customerGateway.updateCustomerEmail(customer.name, cleanEmail);
    }
    return false;
  }

  return true;
}

function triggerGhostProvisionBackground(params: {
  email: string;
  name: string;
  phone?: string | null;
  patientId?: string;
  customerId?: string;
}): void {
  findOrCreateGhostMember({
    email: params.email,
    name: params.name,
    note: `Admin Provisioned | Patient: ${params.patientId || 'New'} | Customer: ${params.customerId || '-'} | Phone: ${params.phone || '-'}`,
    labels: ['Portal-User', 'Admin-Provisioned', 'Customer'],
  }).catch((err) => console.warn('[Portal Users Action] Ghost member sync notice:', err));
}

function revalidateLinkedPatientTags(params: {
  patientId: string;
  customerId?: string;
  newEmail: string;
  oldEmail?: string | null;
}): void {
  revalidateTag(`patient-${params.patientId}`, { expire: 0 });
  revalidateTag('doctype-patient', { expire: 0 });
  revalidateTag(`customer-${params.newEmail}`, { expire: 0 });
  revalidateTag(`patient-email-${params.newEmail}`, { expire: 0 });
  if (params.oldEmail && params.oldEmail !== params.newEmail) {
    revalidateTag(`customer-${params.oldEmail}`, { expire: 0 });
    revalidateTag(`patient-email-${params.oldEmail}`, { expire: 0 });
  }
  if (params.customerId) {
    revalidateTag(`customer-id-${params.customerId}`, { expire: 0 });
    revalidateTag(`patients-cust-${params.customerId}`, { expire: 0 });
    revalidateTag(`patient-cust-${params.customerId}`, { expire: 0 });
  }
  revalidatePath('/admin/settings/portal-users');
  revalidatePath('/admin/settings/staff');
  revalidatePath(`/admin/patients/${encodeURIComponent(params.patientId)}`);
}

async function provisionForExistingPatient(
  input: Extract<ReturnType<ReturnType<typeof buildProvisionPortalAccountSchema>['parse']>, { mode: 'existing_patient' }>,
  actor: { readonly email: string; readonly staffRole: string }
): Promise<
  | { success: true; data: ProvisionPortalAccountResult }
  | { success: false; error: string; conflict?: LinkPatientEmailConflict }
> {
  const cleanEmail = input.email.trim().toLowerCase();

  // Passwordless Google / Email-only linking path
  if (input.authMethod === 'google_email_only') {
    const linkResult = await linkPatientEmailByStaff(actor, {
      patientId: input.patientId,
      newEmail: cleanEmail,
      locale: 'ar',
    });
    if (!linkResult.ok) {
      return {
        success: false,
        error: linkResult.error,
        conflict: linkResult.conflict,
      };
    }

    revalidateLinkedPatientTags({
      patientId: linkResult.patientId,
      customerId: linkResult.customerId,
      newEmail: linkResult.newEmail,
      oldEmail: linkResult.oldEmail,
    });

    return {
      success: true,
      data: {
        email: linkResult.newEmail,
        fullName: input.fullNameHint || linkResult.newEmail,
        mode: 'existing_patient',
        actionTaken: 'email_linked',
        patientId: linkResult.patientId,
        customerId: linkResult.customerId,
        preservedPrimaryCustomerEmail: linkResult.preservedPrimaryCustomerEmail,
        frappeUserMigrated: linkResult.frappeUserMigrated,
      },
    };
  }

  const [patient, existingEmailPatients] = await Promise.all([
    erpnextPatientGateway.findPatientByCode(input.patientId, { skipCache: true }),
    erpnextPatientGateway.findPatientsByEmail(cleanEmail),
  ]);
  if (!patient) {
    return { success: false, error: `ملف المريض [${input.patientId}] غير موجود في ERPNext` };
  }

  const emailOwner = (existingEmailPatients || []).find((p) => p.name !== patient.name);
  if (emailOwner) {
    return {
      success: false,
      error: `ERR_EMAIL_BELONGS_TO_OTHER_PATIENT: البريد [${cleanEmail}] مستخدم بالفعل لملف مريض آخر (${emailOwner.name})`,
      conflict: {
        kind: 'other_patient',
        email: cleanEmail,
        conflictPatientId: emailOwner.name,
        conflictPatientName: emailOwner.patient_name || emailOwner.name,
      },
    };
  }

  const customerGateway = new ERPNextCustomerGateway();
  const existingEmailCustomer = await customerGateway.findCustomerByIdentifier(cleanEmail, {
    skipCache: true,
  });
  if (
    existingEmailCustomer &&
    existingEmailCustomer.name !== (patient.customer || '').trim()
  ) {
    return {
      success: false,
      error: `ERR_EMAIL_OWNED_BY_ORPHAN_CUSTOMER: البريد [${cleanEmail}] مسجل مسبقاً كحساب عميل منفصل (${existingEmailCustomer.name}). استخدم أداة دمج الحسابات لربطه بهذا المريض دون ازدواجية.`,
      conflict: {
        kind: 'orphan_customer',
        email: cleanEmail,
        conflictCustomerId: existingEmailCustomer.name,
        conflictCustomerName: existingEmailCustomer.customer_name || existingEmailCustomer.name,
      },
    };
  }

  const existingUser = await erpnextUserAdminGateway.getUserWithRoles(cleanEmail);
  if (existingUser && isStaffPortalConflict(existingUser)) {
    return {
      success: false,
      error: `ERR_CANNOT_OVERWRITE_STAFF_ACCOUNT: البريد [${cleanEmail}] مسجل كحساب موظف ولا يمكن تعديله من نافذة المرضى`,
    };
  }

  if (existingUser && !input.resetPasswordIfExists) {
    return {
      success: false,
      error: `ERR_PORTAL_USER_ALREADY_EXISTS: يوجد حساب مسجل بالفعل للبريد [${cleanEmail}]، فعّل خيار تحديث كلمة المرور للمتابعة`,
    };
  }

  const { customer } = await resolveOrCreateCustomerForPatient(patient, cleanEmail, customerGateway);

  let actionTaken: 'created' | 'password_reset' = 'created';
  let createdFrappeUser = false;
  if (existingUser) {
    await erpnextUserAdminGateway.updateFrappeUser(cleanEmail, {
      newPassword: input.password,
      enabled: true,
      ...buildPortalUserDemotionUpdates(existingUser),
    });
    actionTaken = 'password_reset';
  } else {
    await erpnextUserAdminGateway.createFrappeUser({
      email: cleanEmail,
      fullName: patient.patient_name || cleanEmail.split('@')[0] || cleanEmail,
      password: input.password,
      userType: STAFF_DIRECTORY_CONFIG.websiteUserType,
      roles: [AUTH_CONFIG.erpnext.defaultUserRole],
      mobileNo: patient.mobile || undefined,
    });
    createdFrappeUser = true;
  }

  let preservedPrimaryCustomerEmail = false;
  try {
    preservedPrimaryCustomerEmail = await syncPatientAndCustomerEmails(
      patient,
      customer,
      cleanEmail,
      customerGateway
    );
  } catch (syncErr) {
    if (createdFrappeUser) {
      try {
        await erpnextUserAdminGateway.deleteFrappeUser(cleanEmail);
      } catch (rollbackErr) {
        console.error('[provisionForExistingPatient] Frappe User rollback failed:', {
          email: cleanEmail,
          error: rollbackErr,
        });
      }
    }
    throw syncErr;
  }

  triggerGhostProvisionBackground({
    email: cleanEmail,
    name: patient.patient_name || cleanEmail,
    phone: patient.mobile,
    patientId: patient.name,
    customerId: customer.name,
  });

  revalidateLinkedPatientTags({
    patientId: patient.name,
    customerId: customer.name,
    newEmail: cleanEmail,
    oldEmail: patient.email,
  });

  return {
    success: true,
    data: {
      email: cleanEmail,
      fullName: patient.patient_name || cleanEmail,
      mode: 'existing_patient',
      actionTaken,
      patientId: patient.name,
      customerId: customer.name,
      preservedPrimaryCustomerEmail,
    },
  };
}

async function provisionForNewCustomer(
  input: Extract<ReturnType<ReturnType<typeof buildProvisionPortalAccountSchema>['parse']>, { mode: 'new_customer' }>
): Promise<{ success: true; data: ProvisionPortalAccountResult } | { success: false; error: string }> {
  const cleanEmail = input.email.trim().toLowerCase();
  const trimmedPhone = (input.phone || '').trim();
  const formattedPhone = trimmedPhone
    ? validatePhoneNumber(trimmedPhone, undefined, input.phoneCountryCode).formatted
    : '';

  const erpRes = await createERPNextUserWithPassword({
    email: cleanEmail,
    name: input.fullName,
    password: input.password,
    phone: formattedPhone,
    country: input.country,
    locale: 'ar',
  });

  if (!erpRes.success) {
    return { success: false, error: erpRes.error || 'فشل في إنشاء حساب البوابة للعميل' };
  }

  triggerGhostProvisionBackground({
    email: cleanEmail,
    name: input.fullName,
    phone: formattedPhone,
    customerId: erpRes.customer?.name,
  });

  revalidatePath('/admin/settings/portal-users');
  revalidatePath('/admin/settings/staff');

  return {
    success: true,
    data: {
      email: cleanEmail,
      fullName: input.fullName,
      mode: 'new_customer',
      actionTaken: 'created',
      customerId: erpRes.customer?.name,
    },
  };
}

/**
 * Provisions or resets patient/customer portal credentials from Admin Console.
 */
export async function provisionPortalAccountAction(
  rawInput: ProvisionPortalAccountInput
): Promise<{
  success: boolean;
  data?: ProvisionPortalAccountResult;
  error?: string;
  conflict?: LinkPatientEmailConflict;
}> {
  try {
    await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('توفير حساب بوابة لمريض أو عميل');

    const session = await auth();
    const actorEmail = ((session?.user?.email as string) || '').trim().toLowerCase();
    const actorRole = ((session?.user as { staffRole?: string; role?: string } | undefined)?.staffRole ||
      (session?.user as { role?: string } | undefined)?.role ||
      'admin');
    if (!actorEmail) {
      throw new Error('ERR_ACTOR_IDENTITY_MISSING: تعذر التحقق من هوية المستخدم الحالي');
    }

    const parsed = buildProvisionPortalAccountSchema('ar').parse(rawInput);

    const outcome =
      parsed.mode === 'existing_patient'
        ? await provisionForExistingPatient(parsed, { email: actorEmail, staffRole: actorRole })
        : await provisionForNewCustomer(parsed);

    if (!outcome.success) {
      return outcome;
    }

    await recordSecurityAuditEvent(
      'portal_account_provisioned',
      actorEmail,
      {
        mode: outcome.data.mode,
        actionTaken: outcome.data.actionTaken,
        targetEmail: outcome.data.email,
        patientId: outcome.data.patientId ?? null,
        customerId: outcome.data.customerId ?? null,
      },
      outcome.data.email
    );

    return outcome;
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في توفير بيانات دخول البوابة'),
    };
  }
}

async function resolveVerifiedPortalUserTarget(targetKey: string): Promise<ERPNextUserWithRoles> {
  const erpUser = await erpnextUserAdminGateway.getUserWithRoles(targetKey);
  if (!erpUser) {
    throw new Error(`ERR_PORTAL_USER_NOT_FOUND: الحساب [${targetKey}] غير موجود في ERPNext`);
  }
  if (isStaffPortalConflict(erpUser)) {
    throw new Error(
      `ERR_CANNOT_OVERWRITE_STAFF_ACCOUNT: البريد [${targetKey}] مسجل كحساب موظف ولا يمكن تعديله من شاشة عملاء ومرضى البوابة`
    );
  }
  return erpUser;
}

/**
 * Enables or disables a Customer/Patient Website User portal account from Admin Console.
 * Automatically repairs misclassified Customer-only System Users to Website User.
 */
export async function togglePortalUserActiveAction(
  rawInput: ToggleStaffActiveInput
): Promise<{ success: boolean; error?: string }> {
  try {
    await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('تغيير حالة حساب بوابة مريض أو عميل');

    const session = await auth();
    const actorEmail = ((session?.user?.email as string) || '').trim().toLowerCase();
    if (!actorEmail) {
      throw new Error('ERR_ACTOR_IDENTITY_MISSING: تعذر التحقق من هوية المستخدم الحالي');
    }

    const parsed = ToggleStaffActiveInputSchema.parse(rawInput);
    const targetKey = parsed.userId.trim().toLowerCase();
    const erpUser = await resolveVerifiedPortalUserTarget(targetKey);
    const frappeTarget = erpUser.name || targetKey;

    await erpnextUserAdminGateway.updateFrappeUser(frappeTarget, {
      enabled: parsed.active,
      ...buildPortalUserDemotionUpdates(erpUser),
    });

    await setPortalAccountRevocationState([targetKey], !parsed.active);

    await recordSecurityAuditEvent(
      'portal_user_status_updated',
      actorEmail,
      { targetUser: targetKey, active: parsed.active },
      targetKey
    );

    revalidatePath('/admin/settings/portal-users');
    revalidatePath('/admin/settings/staff');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في تحديث حالة حساب البوابة'),
    };
  }
}

/**
 * Resets password for an existing Customer/Patient Website User portal account without logging secrets.
 * Automatically repairs misclassified Customer-only System Users to Website User.
 */
export async function resetPortalUserPasswordAction(
  rawInput: ResetStaffPasswordInput
): Promise<{ success: boolean; error?: string }> {
  try {
    await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('تحديث كلمة مرور حساب بوابة');

    const session = await auth();
    const actorEmail = ((session?.user?.email as string) || '').trim().toLowerCase();
    if (!actorEmail) {
      throw new Error('ERR_ACTOR_IDENTITY_MISSING: تعذر التحقق من هوية المستخدم الحالي');
    }

    const parsed = buildResetStaffPasswordSchema('ar').parse(rawInput);
    const targetKey = parsed.userId.trim().toLowerCase();
    const erpUser = await resolveVerifiedPortalUserTarget(targetKey);
    const frappeTarget = erpUser.name || targetKey;

    await erpnextUserAdminGateway.updateFrappeUser(frappeTarget, {
      newPassword: parsed.newPassword,
      ...buildPortalUserDemotionUpdates(erpUser),
    });

    await recordSecurityAuditEvent(
      'portal_user_password_reset',
      actorEmail,
      { targetUser: targetKey },
      targetKey
    );

    revalidatePath('/admin/settings/portal-users');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في تحديث كلمة مرور حساب البوابة'),
    };
  }
}
