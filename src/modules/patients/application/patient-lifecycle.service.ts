import 'server-only';
import { PATIENT_EDIT_CONFIG, PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';
import { getPatientAppointments } from '@/lib/erpnext/services';
import type { AppointmentDoc, CustomerDoc, PatientDoc } from '@/lib/erpnext/types';
import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { getClinicToday } from '@/lib/timezone';
import { recordSecurityAuditEvent } from '@/modules/auth/application/security-audit.service';
import { isStaffPortalConflict } from '@/modules/auth/domain/portal-user-safety';
import { setPortalAccountRevocationState } from '@/modules/auth/infrastructure/portal-revocation.repo';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';
import type { CustomerSubscriptionRecord } from '@/modules/subscriptions/domain/customer-subscription.port';
import {
  erpnextPatientGateway,
  PatientHasLinkedRecordsError,
  type ERPNextPatientGateway,
} from '../infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '../infrastructure/erpnext-customer.gateway';
import {
  countLocalPatientLinkedRecords,
  type LocalPatientLinksSummary,
} from '../infrastructure/patient-local-links.repo';
import type {
  DeactivatePatientAccountParsed,
  DeletePatientInput,
  LifecycleTargetResults,
  PatientLifecyclePreflight,
  ReactivatePatientAccountParsed,
  TargetStepResult,
} from '../domain/account-lifecycle.types';
import {
  PatientEditConflictError,
  PatientNotFoundError,
  type StaffEditActor,
} from './admin-edit-patient.service';

export interface PatientLifecycleDeps {
  readonly patientGateway: Pick<
    ERPNextPatientGateway,
    'findPatientByCode' | 'findPatientsByCustomer' | 'updatePatientStatus' | 'deletePatient'
  >;
  readonly customerGateway: Pick<
    ERPNextCustomerGateway,
    'getCustomerById' | 'setCustomerDisabled'
  >;
  readonly userGateway: Pick<
    typeof erpnextUserAdminGateway,
    'getUserWithRoles' | 'updateFrappeUser'
  >;
  readonly getActiveSubscription: (
    customerId: string
  ) => Promise<CustomerSubscriptionRecord | null>;
  readonly getAppointments: (patientId: string) => Promise<AppointmentDoc[]>;
  readonly countLocalLinks: (patientId: string) => Promise<LocalPatientLinksSummary>;
  readonly setPortalRevocation: (
    identifiers: readonly string[],
    revoked: boolean
  ) => Promise<void>;
  readonly logAuditFn: (entry: AuditEntry) => Promise<void>;
  readonly recordSecurityAudit: (
    eventType: string,
    actorEmail: string,
    details: Record<string, unknown>,
    targetId?: string
  ) => Promise<void>;
}

function createDefaultDeps(): PatientLifecycleDeps {
  return {
    patientGateway: erpnextPatientGateway,
    customerGateway: new ERPNextCustomerGateway(),
    userGateway: erpnextUserAdminGateway,
    getActiveSubscription: (customerId) =>
      erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(customerId),
    getAppointments: getPatientAppointments,
    countLocalLinks: countLocalPatientLinkedRecords,
    setPortalRevocation: setPortalAccountRevocationState,
    logAuditFn: logAudit,
    recordSecurityAudit: recordSecurityAuditEvent,
  };
}

function isPatientDisabled(patient: Pick<PatientDoc, 'status'>): boolean {
  return (patient.status || '').trim().toLowerCase() === 'disabled';
}

function normalizeRealEmail(rawEmail: string | null | undefined): string | null {
  const clean = (rawEmail || '').trim().toLowerCase();
  if (!clean || clean.endsWith(USER_PROVISIONING_CONFIG.syntheticEmailDomain)) {
    return null;
  }
  return clean;
}

function assertNotStale(current: PatientDoc, expectedModified?: string): void {
  if (!expectedModified || !current.modified) return;
  if (current.modified.trim() !== expectedModified.trim()) {
    throw new PatientEditConflictError(current.name);
  }
}

function countUpcomingOpenAppointments(appointments: readonly AppointmentDoc[]): number {
  const today = getClinicToday();
  const upcomingStatuses = new Set<string>(PATIENT_PROFILE_CONFIG.appointmentStatusBuckets.upcoming);
  return appointments.filter((apt) => {
    const status = (apt.status || '').trim();
    const date = (apt.appointment_date || apt.encounter_date || '').trim();
    return upcomingStatuses.has(status) && (!date || date >= today);
  }).length;
}

interface SiblingContext {
  readonly allSiblings: readonly PatientDoc[];
  readonly activeSiblings: readonly PatientDoc[];
  readonly isPortalEmailSharedWithActiveSibling: boolean;
}

async function resolveSiblingContext(
  patient: PatientDoc,
  portalEmail: string | null,
  deps: PatientLifecycleDeps
): Promise<SiblingContext> {
  const customerId = patient.customer?.trim();
  if (!customerId) {
    return {
      allSiblings: [],
      activeSiblings: [],
      isPortalEmailSharedWithActiveSibling: false,
    };
  }
  const members = await deps.patientGateway.findPatientsByCustomer(customerId);
  const allSiblings = members.filter((m) => m.name !== patient.name);
  const activeSiblings = allSiblings.filter((m) => !isPatientDisabled(m));
  const isPortalEmailSharedWithActiveSibling = Boolean(
    portalEmail &&
      activeSiblings.some((s) => normalizeRealEmail(s.email) === portalEmail)
  );
  return { allSiblings, activeSiblings, isPortalEmailSharedWithActiveSibling };
}

async function fetchLinkedPortalContext(
  portalEmail: string | null,
  customerId: string | null,
  deps: PatientLifecycleDeps
): Promise<{
  customer: CustomerDoc | null;
  portalUser: ERPNextUserWithRoles | null;
  subscription: CustomerSubscriptionRecord | null;
}> {
  const [customer, portalUser, subscription] = await Promise.all([
    customerId ? deps.customerGateway.getCustomerById(customerId, { skipCache: true }) : Promise.resolve(null),
    portalEmail ? deps.userGateway.getUserWithRoles(portalEmail) : Promise.resolve(null),
    customerId ? deps.getActiveSubscription(customerId) : Promise.resolve(null),
  ]);
  return { customer, portalUser, subscription };
}

/**
 * Pure read query gathering family-sharing, portal user, subscription, appointment,
 * and local SQL linkage facts before staff confirms a Delete or Deactivate action.
 */
export async function getPatientLifecyclePreflight(
  patientId: string,
  deps: PatientLifecycleDeps = createDefaultDeps()
): Promise<PatientLifecyclePreflight> {
  const cleanId = patientId.trim();
  const patient = await deps.patientGateway.findPatientByCode(cleanId, { skipCache: true });
  if (!patient) {
    throw new PatientNotFoundError(cleanId);
  }

  const portalEmail = normalizeRealEmail(patient.email);
  const customerId = patient.customer?.trim() || null;

  const [siblingCtx, linkedCtx, appointments, localLinks] = await Promise.all([
    resolveSiblingContext(patient, portalEmail, deps),
    fetchLinkedPortalContext(portalEmail, customerId, deps),
    deps.getAppointments(patient.name),
    deps.countLocalLinks(patient.name),
  ]);

  const activeSub =
    linkedCtx.subscription && linkedCtx.subscription.tier !== 'free'
      ? {
          tier: linkedCtx.subscription.tier,
          expiresAt: linkedCtx.subscription.expiresAt ?? null,
        }
      : null;

  return {
    patientId: patient.name,
    patientName: patient.patient_name || patient.name,
    status: patient.status || 'Active',
    modified: patient.modified ?? null,
    customerId,
    customerDisabled: linkedCtx.customer?.disabled === 1 || linkedCtx.customer?.disabled === true,
    portalEmail,
    portalUserExists: Boolean(linkedCtx.portalUser),
    portalUserEnabled: Boolean(linkedCtx.portalUser?.enabled),
    isStaffPortalConflict: linkedCtx.portalUser ? isStaffPortalConflict(linkedCtx.portalUser) : false,
    isPortalEmailSharedWithActiveSibling: siblingCtx.isPortalEmailSharedWithActiveSibling,
    activeSiblingCount: siblingCtx.activeSiblings.length,
    totalSiblingCount: siblingCtx.allSiblings.length,
    activeSubscription: activeSub,
    upcomingOpenAppointmentsCount: countUpcomingOpenAppointments(appointments),
    localLinks,
  };
}

export type DeletePatientServiceResult =
  | { readonly ok: true; readonly patientId: string }
  | {
      readonly ok: false;
      readonly code: 'HAS_LINKED_RECORDS';
      readonly localLinks?: LocalPatientLinksSummary;
      readonly erpnextDetail?: string;
    };

/**
 * Deletes a Patient record only when zero linked records exist in BOTH local MariaDB and ERPNext.
 */
export async function deletePatientByStaff(
  actor: StaffEditActor,
  input: DeletePatientInput,
  deps: PatientLifecycleDeps = createDefaultDeps()
): Promise<DeletePatientServiceResult> {
  const current = await deps.patientGateway.findPatientByCode(input.patientId, { skipCache: true });
  if (!current) {
    throw new PatientNotFoundError(input.patientId);
  }
  assertNotStale(current, input.expectedModified);

  const localLinks = await deps.countLocalLinks(current.name);
  if (localLinks.total > 0) {
    return { ok: false, code: 'HAS_LINKED_RECORDS', localLinks };
  }

  try {
    await deps.patientGateway.deletePatient(current.name);
  } catch (err) {
    if (err instanceof PatientHasLinkedRecordsError) {
      return { ok: false, code: 'HAS_LINKED_RECORDS', erpnextDetail: err.detail };
    }
    throw err;
  }

  await deps.setPortalRevocation([current.name], false);
  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.accountDelete,
    targetType: 'Patient',
    targetId: current.name,
    metadata: { hadCustomer: Boolean(current.customer) },
  });
  await deps.recordSecurityAudit(
    PATIENT_EDIT_CONFIG.auditActions.accountDelete,
    actor.email,
    { patientId: current.name, customerId: current.customer ?? null },
    current.name
  );

  return { ok: true, patientId: current.name };
}

function formatStepError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function hasAnyFailure(results: LifecycleTargetResults): boolean {
  return (
    results.sessionRevocation.status === 'failed' ||
    results.portalUser.status === 'failed' ||
    results.patient.status === 'failed' ||
    results.customer.status === 'failed'
  );
}

async function runStep(fn: () => Promise<TargetStepResult>): Promise<TargetStepResult> {
  try {
    return await fn();
  } catch (err) {
    return { status: 'failed', reason: formatStepError(err) };
  }
}

export interface AccountLifecycleServiceResult {
  readonly patientId: string;
  readonly partialFailure: boolean;
  readonly targetResults: LifecycleTargetResults;
}

/**
 * Coordinates fail-safe deactivation across Redis revocation, Frappe Website User,
 * ERPNext Patient, and ERPNext Customer while protecting shared family accounts and staff logins.
 */
export async function deactivatePatientAccountByStaff(
  actor: StaffEditActor,
  input: DeactivatePatientAccountParsed,
  deps: PatientLifecycleDeps = createDefaultDeps()
): Promise<AccountLifecycleServiceResult> {
  const current = await deps.patientGateway.findPatientByCode(input.patientId, { skipCache: true });
  if (!current) {
    throw new PatientNotFoundError(input.patientId);
  }
  assertNotStale(current, input.expectedModified);

  const portalEmail = normalizeRealEmail(current.email);
  const customerId = current.customer?.trim() || null;
  const siblingCtx = await resolveSiblingContext(current, portalEmail, deps);
  const portalUser = portalEmail ? await deps.userGateway.getUserWithRoles(portalEmail) : null;

  const isStaffConflict = portalUser ? isStaffPortalConflict(portalUser) : false;
  const shouldDisablePortalUser =
    input.disablePortalLogin &&
    Boolean(portalUser) &&
    !isStaffConflict &&
    !siblingCtx.isPortalEmailSharedWithActiveSibling;
  const shouldDisableCustomer =
    input.disableCustomerIfLastActive &&
    Boolean(customerId) &&
    siblingCtx.activeSiblings.length === 0;

  const revocationIds = [
    current.name,
    ...(shouldDisablePortalUser && portalEmail ? [portalEmail] : []),
    ...(shouldDisableCustomer && customerId ? [customerId] : []),
  ];

  // Fail-safe order: cut off access first (Redis -> Frappe User -> Patient -> Customer)
  const sessionRevocation = await runStep(async () => {
    await deps.setPortalRevocation(revocationIds, true);
    return { status: 'succeeded' };
  });

  const portalUserResult = await runStep(async () => {
    if (!input.disablePortalLogin) return { status: 'skipped', reason: 'disabled_by_operator' };
    if (!portalUser) return { status: 'skipped', reason: 'no_portal_user' };
    if (isStaffConflict) return { status: 'skipped', reason: 'staff_account_protected' };
    if (siblingCtx.isPortalEmailSharedWithActiveSibling) {
      return { status: 'skipped', reason: 'shared_with_active_sibling' };
    }
    if (!portalUser.enabled) return { status: 'skipped', reason: 'already_disabled' };
    await deps.userGateway.updateFrappeUser(portalUser.name || portalEmail!, { enabled: false });
    return { status: 'succeeded' };
  });

  const patientResult = await runStep(async () => {
    if (isPatientDisabled(current)) return { status: 'skipped', reason: 'already_disabled' };
    await deps.patientGateway.updatePatientStatus(current.name, 'Disabled');
    return { status: 'succeeded' };
  });

  const customerResult = await runStep(async () => {
    if (!input.disableCustomerIfLastActive) return { status: 'skipped', reason: 'disabled_by_operator' };
    if (!customerId) return { status: 'skipped', reason: 'no_customer' };
    if (siblingCtx.activeSiblings.length > 0) {
      return { status: 'skipped', reason: 'active_siblings_remain' };
    }
    await deps.customerGateway.setCustomerDisabled(customerId, true);
    return { status: 'succeeded' };
  });

  const targetResults: LifecycleTargetResults = {
    sessionRevocation,
    portalUser: portalUserResult,
    patient: patientResult,
    customer: customerResult,
  };
  const partialFailure = hasAnyFailure(targetResults);

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.accountDeactivate,
    targetType: 'Patient',
    targetId: current.name,
    metadata: {
      reason: input.reason || null,
      partialFailure,
      targetResults,
    },
  });
  await deps.recordSecurityAudit(
    PATIENT_EDIT_CONFIG.auditActions.accountDeactivate,
    actor.email,
    { patientId: current.name, customerId, partialFailure, targetResults },
    current.name
  );

  return { patientId: current.name, partialFailure, targetResults };
}

/**
 * Reactivates a disabled patient account across Patient, Customer, Frappe Website User,
 * and clears Redis portal revocation entries.
 */
export async function reactivatePatientAccountByStaff(
  actor: StaffEditActor,
  input: ReactivatePatientAccountParsed,
  deps: PatientLifecycleDeps = createDefaultDeps()
): Promise<AccountLifecycleServiceResult> {
  const current = await deps.patientGateway.findPatientByCode(input.patientId, { skipCache: true });
  if (!current) {
    throw new PatientNotFoundError(input.patientId);
  }
  assertNotStale(current, input.expectedModified);

  const portalEmail = normalizeRealEmail(current.email);
  const customerId = current.customer?.trim() || null;
  const portalUser = portalEmail ? await deps.userGateway.getUserWithRoles(portalEmail) : null;
  const isStaffConflict = portalUser ? isStaffPortalConflict(portalUser) : false;

  const patientResult = await runStep(async () => {
    if (!isPatientDisabled(current)) return { status: 'skipped', reason: 'already_active' };
    await deps.patientGateway.updatePatientStatus(current.name, 'Active');
    return { status: 'succeeded' };
  });

  const customerResult = await runStep(async () => {
    if (!input.reactivateCustomer) return { status: 'skipped', reason: 'disabled_by_operator' };
    if (!customerId) return { status: 'skipped', reason: 'no_customer' };
    await deps.customerGateway.setCustomerDisabled(customerId, false);
    return { status: 'succeeded' };
  });

  const portalUserResult = await runStep(async () => {
    if (!input.reactivatePortalLogin) return { status: 'skipped', reason: 'disabled_by_operator' };
    if (!portalUser) return { status: 'skipped', reason: 'no_portal_user' };
    if (isStaffConflict) return { status: 'skipped', reason: 'staff_account_protected' };
    if (portalUser.enabled) return { status: 'skipped', reason: 'already_enabled' };
    await deps.userGateway.updateFrappeUser(portalUser.name || portalEmail!, { enabled: true });
    return { status: 'succeeded' };
  });

  const revocationClearIds = [
    current.name,
    ...(portalEmail && !isStaffConflict ? [portalEmail] : []),
    ...(customerId && input.reactivateCustomer ? [customerId] : []),
  ];
  const sessionRevocation = await runStep(async () => {
    await deps.setPortalRevocation(revocationClearIds, false);
    return { status: 'succeeded' };
  });

  const targetResults: LifecycleTargetResults = {
    sessionRevocation,
    portalUser: portalUserResult,
    patient: patientResult,
    customer: customerResult,
  };
  const partialFailure = hasAnyFailure(targetResults);

  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.accountReactivate,
    targetType: 'Patient',
    targetId: current.name,
    metadata: { reason: input.reason || null, partialFailure, targetResults },
  });
  await deps.recordSecurityAudit(
    PATIENT_EDIT_CONFIG.auditActions.accountReactivate,
    actor.email,
    { patientId: current.name, customerId, partialFailure, targetResults },
    current.name
  );

  return { patientId: current.name, partialFailure, targetResults };
}
