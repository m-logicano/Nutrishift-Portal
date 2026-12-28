import 'server-only';
import { PATIENT_EDIT_CONFIG } from '@/config/patient-profile';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { resolveCustomerTerritory } from '@/config/auth';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';
import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { recordSecurityAuditEvent } from '@/modules/auth/application/security-audit.service';
import { isStaffPortalConflict } from '@/modules/auth/domain/portal-user-safety';
import { setPortalAccountRevocationState } from '@/modules/auth/infrastructure/portal-revocation.repo';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';
import {
  erpnextPatientGateway,
  type ERPNextPatientGateway,
} from '../infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '../infrastructure/erpnext-customer.gateway';
import {
  countLocalPatientLinkedRecords,
  type LocalPatientLinksSummary,
} from '../infrastructure/patient-local-links.repo';
import {
  transferLocalPatientRecordsInTransaction,
  type TransferLocalRecordsInput,
} from '../infrastructure/patient-merge-local.repo';
import {
  erpnextPatientMergeGateway,
  type ERPNextPatientMergeGateway,
} from '../infrastructure/erpnext-patient-merge.gateway';
import { isSyntheticPortalEmail } from '../domain/synthetic-email';
import type {
  AccountMergeExecutionResult,
  AccountMergePreflight,
  ExecuteAccountMergeParsed,
  LocalMergeTransferSummary,
  MergeEntitySnapshot,
  MergeFieldChoice,
  SourceDisposition,
} from '../domain/patient-merge.types';
import {
  PatientEditConflictError,
  PatientNotFoundError,
  PatientStatusForbiddenError,
  type StaffEditActor,
} from '../domain/patient-edit.errors';

export interface AccountMergeDeps {
  readonly patientGateway: Pick<
    ERPNextPatientGateway,
    | 'findPatientByCode'
    | 'findPatientsByCustomer'
    | 'updatePatientEmailAndCustomer'
    | 'updatePatientIdentity'
  >;
  readonly customerGateway: Pick<
    ERPNextCustomerGateway,
    'getCustomerById' | 'createCustomer' | 'updateCustomerEmail' | 'updateCustomerPhone'
  >;
  readonly userGateway: Pick<
    typeof erpnextUserAdminGateway,
    'getUserWithRoles' | 'renameFrappeUser' | 'updateFrappeUser'
  >;
  readonly mergeGateway: Pick<
    ERPNextPatientMergeGateway,
    'countLinkedRecords' | 'mergeOrArchivePatient' | 'mergeOrArchiveCustomer'
  >;
  readonly countLocalLinks: (patientId: string) => Promise<LocalPatientLinksSummary>;
  readonly transferLocalRecords: (
    input: TransferLocalRecordsInput
  ) => Promise<LocalMergeTransferSummary>;
  readonly setPortalRevocation: (identifiers: readonly string[], revoked: boolean) => Promise<void>;
  readonly logAuditFn: (entry: AuditEntry) => Promise<void>;
  readonly recordSecurityAudit: (
    eventType: string,
    actorEmail: string,
    details: Record<string, unknown>,
    targetId?: string
  ) => Promise<void>;
}

function createDefaultDeps(): AccountMergeDeps {
  return {
    patientGateway: erpnextPatientGateway,
    customerGateway: new ERPNextCustomerGateway(),
    userGateway: erpnextUserAdminGateway,
    mergeGateway: erpnextPatientMergeGateway,
    countLocalLinks: countLocalPatientLinkedRecords,
    transferLocalRecords: transferLocalPatientRecordsInTransaction,
    setPortalRevocation: setPortalAccountRevocationState,
    logAuditFn: logAudit,
    recordSecurityAudit: recordSecurityAuditEvent,
  };
}

const ZERO_LOCAL_LINKS: LocalPatientLinksSummary = {
  total: 0,
  counts: { assessments: 0, inbodyAndReports: 0, investigations: 0, externalLinks: 0 },
};

function assertCanMerge(staffRole: string): void {
  if (!(STAFF_ROLE_GROUPS.clinicManagement as readonly string[]).includes(staffRole)) {
    throw new PatientStatusForbiddenError(staffRole);
  }
}

function assertNotStale(recordId: string, liveModified: string | null | undefined, expected?: string): void {
  if (!expected || !liveModified) return;
  if (liveModified.trim() !== expected.trim()) {
    throw new PatientEditConflictError(recordId);
  }
}

async function buildPatientSnapshot(
  patient: PatientDoc,
  deps: AccountMergeDeps
): Promise<MergeEntitySnapshot> {
  const emailLower = (patient.email || '').trim().toLowerCase() || null;
  const customerId = (patient.customer || '').trim() || null;
  const [erpnextCounts, localLinks, portalUser] = await Promise.all([
    deps.mergeGateway.countLinkedRecords({ patientId: patient.name, customerId }),
    deps.countLocalLinks(patient.name),
    emailLower ? deps.userGateway.getUserWithRoles(emailLower) : Promise.resolve(null),
  ]);

  return {
    kind: 'patient',
    id: patient.name,
    displayName: patient.patient_name || patient.name,
    email: emailLower,
    isSyntheticEmail: isSyntheticPortalEmail(emailLower),
    mobile: patient.mobile?.trim() || null,
    status: patient.status || 'Active',
    customerId,
    modified: patient.modified ?? null,
    familyRole: patient.custom_family_role ?? null,
    hasPortalUser: Boolean(portalUser),
    isStaffConflict: portalUser ? isStaffPortalConflict(portalUser) : false,
    erpnextCounts,
    localLinks,
  };
}

async function buildLeadSnapshot(
  customer: CustomerDoc,
  deps: AccountMergeDeps
): Promise<MergeEntitySnapshot> {
  const emailLower = (customer.email_id || '').trim().toLowerCase() || null;
  const [erpnextCounts, portalUser] = await Promise.all([
    deps.mergeGateway.countLinkedRecords({ customerId: customer.name }),
    emailLower ? deps.userGateway.getUserWithRoles(emailLower) : Promise.resolve(null),
  ]);

  return {
    kind: 'customer_lead',
    id: customer.name,
    displayName: customer.customer_name || customer.name,
    email: emailLower,
    isSyntheticEmail: isSyntheticPortalEmail(emailLower),
    mobile: customer.mobile_no?.trim() || null,
    status: customer.disabled === 1 || customer.disabled === true ? 'Disabled' : 'Active',
    customerId: customer.name,
    modified: null,
    familyRole: null,
    hasPortalUser: Boolean(portalUser),
    isStaffConflict: portalUser ? isStaffPortalConflict(portalUser) : false,
    erpnextCounts,
    localLinks: ZERO_LOCAL_LINKS,
  };
}

function resolveDefaultEmailChoice(
  target: MergeEntitySnapshot,
  source: MergeEntitySnapshot
): MergeFieldChoice {
  const targetReal = Boolean(target.email) && !target.isSyntheticEmail;
  const sourceReal = Boolean(source.email) && !source.isSyntheticEmail;
  if (!targetReal && sourceReal) return 'source';
  return 'target';
}

/**
 * Pure read query generating a side-by-side preflight summary for either:
 * - `absorb_lead`: Orphan Gmail/Portal Customer -> Existing Patient
 * - `merge_patients`: Duplicate Patient -> Primary Patient
 */
export async function getAccountMergePreflight(
  params:
    | { readonly mode: 'absorb_lead'; readonly targetPatientId: string; readonly sourceCustomerId: string }
    | { readonly mode: 'merge_patients'; readonly targetPatientId: string; readonly sourcePatientId: string },
  deps: AccountMergeDeps = createDefaultDeps()
): Promise<AccountMergePreflight> {
  const targetPatient = await deps.patientGateway.findPatientByCode(params.targetPatientId, {
    skipCache: true,
  });
  if (!targetPatient) {
    throw new PatientNotFoundError(params.targetPatientId);
  }

  const target = await buildPatientSnapshot(targetPatient, deps);
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (target.isStaffConflict) {
    blockers.push('Target patient email belongs to a protected staff account.');
  }

  let source: MergeEntitySnapshot;
  if (params.mode === 'absorb_lead') {
    const sourceCustomer = await deps.customerGateway.getCustomerById(params.sourceCustomerId, {
      skipCache: true,
    });
    if (!sourceCustomer) {
      throw new PatientNotFoundError(params.sourceCustomerId);
    }
    if (sourceCustomer.name === target.customerId) {
      blockers.push('This lead customer is already linked to the target patient.');
    }
    const attachedPatients = await deps.patientGateway.findPatientsByCustomer(sourceCustomer.name);
    if (attachedPatients.length > 0) {
      blockers.push(
        `Customer ${sourceCustomer.name} is already linked to Patient ${attachedPatients[0]?.name}. Use Patient-to-Patient merge instead.`
      );
    }
    source = await buildLeadSnapshot(sourceCustomer, deps);
  } else {
    if (params.sourcePatientId.trim() === params.targetPatientId.trim()) {
      blockers.push('Cannot merge a patient record into itself.');
    }
    const sourcePatient = await deps.patientGateway.findPatientByCode(params.sourcePatientId, {
      skipCache: true,
    });
    if (!sourcePatient) {
      throw new PatientNotFoundError(params.sourcePatientId);
    }
    source = await buildPatientSnapshot(sourcePatient, deps);
  }

  if (source.isStaffConflict) {
    blockers.push('Source account email belongs to a protected staff account and cannot be merged.');
  }

  if (source.erpnextCounts.invoices > 0 || source.erpnextCounts.subscriptions > 0) {
    warnings.push(
      'Source has financial invoices/subscriptions; ERPNext hard merge will be attempted first, falling back to archive if locked.'
    );
  }

  const defaultEmailChoice = resolveDefaultEmailChoice(target, source);
  const defaultPhoneChoice: MergeFieldChoice = !target.mobile && source.mobile ? 'source' : 'target';

  return {
    mode: params.mode,
    target,
    source,
    blockers,
    warnings,
    defaultEmailChoice,
    defaultPhoneChoice,
  };
}

async function reconcileFrappeUsersOnMerge(params: {
  readonly winningEmail: string | null;
  readonly losingEmails: readonly string[];
  readonly deps: AccountMergeDeps;
  readonly notes: string[];
}): Promise<AccountMergeExecutionResult['frappeUserAction']> {
  const { winningEmail, losingEmails, deps, notes } = params;
  const cleanWinning = winningEmail?.trim().toLowerCase() || null;
  const distinctLosing = Array.from(
    new Set(
      losingEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.length > 0 && e !== cleanWinning)
    )
  );

  const winningUser: ERPNextUserWithRoles | null = cleanWinning
    ? await deps.userGateway.getUserWithRoles(cleanWinning)
    : null;

  let action: AccountMergeExecutionResult['frappeUserAction'] = winningUser ? 'kept_winning' : 'none';

  for (const losingEmail of distinctLosing) {
    const losingUser = await deps.userGateway.getUserWithRoles(losingEmail);
    if (!losingUser || isStaffPortalConflict(losingUser)) continue;

    // If no Frappe User exists for winningEmail yet and losingEmail had a Website User,
    // rename it to preserve the patient's existing password hash!
    if (cleanWinning && !winningUser && action !== 'migrated') {
      try {
        await deps.userGateway.renameFrappeUser(losingUser.name || losingEmail, cleanWinning);
        action = 'migrated';
        notes.push(`Migrated Frappe portal login from ${losingEmail} to ${cleanWinning}.`);
        continue;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        notes.push(`Could not rename Frappe User ${losingEmail} (${msg}); disabling instead.`);
        action = 'warning';
      }
    }

    if (losingUser.enabled) {
      try {
        await deps.userGateway.updateFrappeUser(losingUser.name || losingEmail, { enabled: false });
        if (action === 'none') action = 'disabled_source';
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        notes.push(`Warning: failed to disable losing Frappe User ${losingEmail} (${msg}).`);
        action = 'warning';
      }
    }
  }

  return action;
}

async function ensureTargetCustomer(
  targetPatient: PatientDoc,
  winningEmail: string | null,
  winningPhone: string | null,
  deps: AccountMergeDeps
): Promise<CustomerDoc> {
  if (targetPatient.customer?.trim()) {
    const existing = await deps.customerGateway.getCustomerById(targetPatient.customer, {
      skipCache: true,
    });
    if (existing) return existing;
  }

  return deps.customerGateway.createCustomer({
    customer_name: targetPatient.patient_name || targetPatient.name,
    email_id:
      winningEmail ||
      (targetPatient.email || '').trim().toLowerCase() ||
      `${targetPatient.name.toLowerCase()}@portal.nutri-shift.com`,
    mobile_no: winningPhone || targetPatient.mobile || undefined,
    territory: resolveCustomerTerritory(targetPatient.country || undefined),
  });
}

function shouldUpdateSharedCustomerEmail(
  targetPatient: PatientDoc,
  siblings: readonly PatientDoc[],
  customer: CustomerDoc
): boolean {
  const existingEmail = (customer.email_id || '').trim().toLowerCase();
  if (!existingEmail || isSyntheticPortalEmail(existingEmail)) return true;
  if (siblings.length <= 1) return true;
  return (targetPatient.custom_family_role || '').trim() === 'Primary Account Holder';
}

/**
 * Executes an audited account merge for `admin` or `clinic_manager`.
 * Attempts ERPNext hard merge/delete first and falls back cleanly to disabling/archiving
 * with cleared emails so shadow/collision bugs can never recur.
 */
export async function executeAccountMergeByStaff(
  actor: StaffEditActor,
  input: ExecuteAccountMergeParsed,
  deps: AccountMergeDeps = createDefaultDeps()
): Promise<AccountMergeExecutionResult> {
  assertCanMerge(actor.staffRole);

  const preflight = await getAccountMergePreflight(
    input.mode === 'absorb_lead'
      ? {
          mode: 'absorb_lead',
          targetPatientId: input.targetPatientId,
          sourceCustomerId: input.sourceCustomerId,
        }
      : {
          mode: 'merge_patients',
          targetPatientId: input.targetPatientId,
          sourcePatientId: input.sourcePatientId,
        },
    deps
  );

  if (preflight.blockers.length > 0) {
    throw new Error(preflight.blockers.join(' '));
  }

  const targetPatient = await deps.patientGateway.findPatientByCode(input.targetPatientId, {
    skipCache: true,
  });
  if (!targetPatient) {
    throw new PatientNotFoundError(input.targetPatientId);
  }
  assertNotStale(targetPatient.name, targetPatient.modified, input.expectedTargetModified);

  if (input.mode === 'merge_patients') {
    const sourcePatient = await deps.patientGateway.findPatientByCode(input.sourcePatientId, {
      skipCache: true,
    });
    if (!sourcePatient) {
      throw new PatientNotFoundError(input.sourcePatientId);
    }
    assertNotStale(sourcePatient.name, sourcePatient.modified, input.expectedSourceModified);
  }

  const notes: string[] = [];
  const winningEmail =
    (input.keepEmailChoice === 'source'
      ? preflight.source.email || preflight.target.email
      : preflight.target.email || preflight.source.email
    )?.toLowerCase() || null;

  const keepPhoneChoice: MergeFieldChoice =
    input.mode === 'merge_patients' ? input.keepPhoneChoice : 'target';
  const winningPhone =
    keepPhoneChoice === 'source'
      ? preflight.source.mobile || preflight.target.mobile
      : preflight.target.mobile || preflight.source.mobile;

  const targetCustomer = await ensureTargetCustomer(targetPatient, winningEmail, winningPhone, deps);
  const sourcePatientId = input.mode === 'merge_patients' ? input.sourcePatientId : null;
  const sourceCustomerId = preflight.source.customerId;

  // 1. Transfer local MariaDB records atomically first
  const localTransfer = await deps.transferLocalRecords({
    sourcePatientId,
    targetPatientId: targetPatient.name,
    sourceCustomerId,
    targetCustomerId: targetCustomer.name,
  });

  // 2. Hard-merge / delete / disable source Patient in ERPNext (if Patient-to-Patient)
  let patientDisposition: SourceDisposition = 'skipped';
  if (sourcePatientId) {
    const patRes = await deps.mergeGateway.mergeOrArchivePatient(sourcePatientId, targetPatient.name);
    patientDisposition = patRes.disposition;
    if (patRes.note) notes.push(patRes.note);
  }

  // 3. Hard-merge / delete / disable source Customer in ERPNext (only if distinct and no remaining patients)
  let customerDisposition: SourceDisposition = 'skipped';
  if (sourceCustomerId && sourceCustomerId !== targetCustomer.name) {
    const remainingOnSourceCust = await deps.patientGateway.findPatientsByCustomer(sourceCustomerId);
    const otherActiveOnSource = remainingOnSourceCust.filter(
      (p) =>
        p.name !== sourcePatientId &&
        p.name !== targetPatient.name &&
        (p.status || 'Active').trim().toLowerCase() !== 'disabled'
    );
    if (otherActiveOnSource.length === 0) {
      const custRes = await deps.mergeGateway.mergeOrArchiveCustomer(
        sourceCustomerId,
        targetCustomer.name
      );
      customerDisposition = custRes.disposition;
      if (custRes.note) notes.push(custRes.note);
    } else {
      notes.push(
        `Source Customer ${sourceCustomerId} retained because ${otherActiveOnSource.length} other family patient(s) remain linked.`
      );
    }
  }

  // 4. Apply winning email & phone onto surviving Patient & Customer
  if (winningEmail) {
    await deps.patientGateway.updatePatientEmailAndCustomer(
      targetPatient.name,
      winningEmail,
      targetCustomer.name
    );
    const siblings = await deps.patientGateway.findPatientsByCustomer(targetCustomer.name);
    if (shouldUpdateSharedCustomerEmail(targetPatient, siblings, targetCustomer)) {
      await deps.customerGateway.updateCustomerEmail(targetCustomer.name, winningEmail);
    }
  }

  if (winningPhone && winningPhone !== (targetPatient.mobile || '').trim()) {
    await deps.patientGateway.updatePatientIdentity({
      patientId: targetPatient.name,
      patientName: targetPatient.patient_name || targetPatient.name,
      mobile: winningPhone,
    });
    await deps.customerGateway.updateCustomerPhone(targetCustomer.name, winningPhone);
  }

  // 5. Reconcile Frappe Website Users so Google + Email/Phone+Password stay in sync
  const losingEmails = [preflight.target.email, preflight.source.email].filter(
    (e): e is string => Boolean(e) && e !== winningEmail
  );
  const frappeUserAction = await reconcileFrappeUsersOnMerge({
    winningEmail,
    losingEmails,
    deps,
    notes,
  });

  // 6. Sync Redis portal revocation: revoke losing source IDs, un-revoke surviving IDs
  const idsToRevoke = [
    ...(sourcePatientId ? [sourcePatientId] : []),
    ...losingEmails,
  ];
  if (idsToRevoke.length > 0) {
    await deps.setPortalRevocation(idsToRevoke, true);
  }
  const idsToUnrevoke = [
    targetPatient.name,
    targetCustomer.name,
    ...(winningEmail ? [winningEmail] : []),
  ];
  await deps.setPortalRevocation(idsToUnrevoke, false);

  // 7. Write PHI-free audit logs
  const sourceId = sourcePatientId || sourceCustomerId || '';
  await deps.logAuditFn({
    actor: actor.email,
    actorRole: actor.staffRole,
    action: PATIENT_EDIT_CONFIG.auditActions.accountMerge,
    targetType: 'Patient',
    targetId: targetPatient.name,
    metadata: {
      mode: input.mode,
      sourceId,
      patientDisposition,
      customerDisposition,
      frappeUserAction,
      localRowsUpdated: localTransfer.totalUpdated,
      localRowsDeduped: localTransfer.totalDeduped,
      reason: input.reason || null,
    },
  });
  await deps.recordSecurityAudit(
    PATIENT_EDIT_CONFIG.auditActions.accountMerge,
    actor.email,
    {
      mode: input.mode,
      targetPatientId: targetPatient.name,
      targetCustomerId: targetCustomer.name,
      sourceId,
      patientDisposition,
      customerDisposition,
      frappeUserAction,
    },
    targetPatient.name
  );

  return {
    mode: input.mode,
    targetPatientId: targetPatient.name,
    targetCustomerId: targetCustomer.name,
    sourceId,
    winningEmail,
    winningPhone,
    patientDisposition,
    customerDisposition,
    frappeUserAction,
    localTransfer,
    notes,
  };
}
