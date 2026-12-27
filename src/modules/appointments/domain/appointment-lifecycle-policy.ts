import type { AppointmentStatus } from './appointment.types';

/**
 * Statuses staff (reception / clinic manager / admin) are allowed to cancel.
 * Patients on the self-service portal remain limited to CANCELLABLE_STATUSES ('Scheduled', 'Open').
 */
export const STAFF_CANCELLABLE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Open',
  'Checked In',
] as const;

/**
 * Statuses eligible for permanent hard deletion when ALL safety guards (G1-G7) pass.
 */
export const DELETABLE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Open',
  'No-Show',
  'Cancelled',
] as const;

/**
 * Statuses eligible for rescheduling.
 */
export const LIFECYCLE_RESCHEDULABLE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Open',
  'No-Show',
] as const;

export const LIFECYCLE_BLOCK_REASON_CODES = [
  'MISSING_PRACTITIONER',
  'ALREADY_CHECKED_IN',
  'IN_EXAMINATION',
  'COMPLETED',
  'CANCELLED',
  'RESCHEDULED',
  'NO_SHOW',
  'CHECKED_IN_DELETE_BLOCKED',
  'LINKED_INVOICE',
  'HAS_PAYMENT',
  'PENDING_PAYMENT_PROOF',
  'INSURANCE_LINKED',
  'HAS_CLINICAL_ENCOUNTER',
  'HAS_VITALS',
  'HAS_COMPLETED_ASSESSMENTS',
] as const;

export type LifecycleBlockReasonCode = (typeof LIFECYCLE_BLOCK_REASON_CODES)[number];

export type LifecycleActionEligibility =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reasonCode: LifecycleBlockReasonCode };

export interface AppointmentLifecycleSubject {
  readonly status: string;
  readonly clinicalStatus?: string | null;
  readonly practitionerId?: string | null;
  readonly paymentStatus?: string | null;
  readonly paidAmount?: number | null;
  readonly refSalesInvoice?: string | null;
  readonly invoiced?: number | boolean | null;
  readonly hasVitals?: boolean | null;
  readonly completedAssessmentsCount?: number | null;
  readonly hasClinicalEncounter?: boolean | null;
  readonly hasPendingPaymentProof?: boolean | null;
}

export interface AppointmentLifecycleActionsEvaluation {
  readonly reschedule: LifecycleActionEligibility;
  readonly cancel: LifecycleActionEligibility;
  readonly delete: LifecycleActionEligibility;
  readonly hasFinancialTrail: boolean;
}

/**
 * Normalizes ERPNext appointment status values (including custom_clinical_status override for active exam).
 */
export function normalizeAppointmentLifecycleStatus(
  status: string,
  clinicalStatus?: string | null
): string {
  if (status === 'No Show') {
    return 'No-Show';
  }
  if (status === 'Checked In' && clinicalStatus === 'In Examination') {
    return 'In Examination';
  }
  return status;
}

export function canStaffCancelAppointment(status: string, clinicalStatus?: string | null): boolean {
  const normalized = normalizeAppointmentLifecycleStatus(status, clinicalStatus);
  return (STAFF_CANCELLABLE_STATUSES as readonly string[]).includes(normalized);
}

export function isDeletableStatus(status: string, clinicalStatus?: string | null): boolean {
  const normalized = normalizeAppointmentLifecycleStatus(status, clinicalStatus);
  return (DELETABLE_STATUSES as readonly string[]).includes(normalized);
}

/**
 * Returns true if the appointment has any financial commitment (invoice, collected payment, or insurance).
 * Used to warn staff during cancellation and block hard deletion.
 */
export function hasAppointmentFinancialTrail(subject: AppointmentLifecycleSubject): boolean {
  const isInvoiced =
    Boolean(subject.refSalesInvoice && subject.refSalesInvoice.trim()) ||
    subject.invoiced === 1 ||
    subject.invoiced === true;
  const hasPaidAmount = typeof subject.paidAmount === 'number' && subject.paidAmount > 0;
  const isPaidStatus =
    subject.paymentStatus === 'Paid' || subject.paymentStatus === 'Partially Paid';
  const isInsurance = subject.paymentStatus === 'Insurance';
  return isInvoiced || hasPaidAmount || isPaidStatus || isInsurance;
}

function getStatusBlockReason(
  normalizedStatus: string,
  mode: 'reschedule' | 'cancel' | 'delete'
): LifecycleBlockReasonCode {
  switch (normalizedStatus) {
    case 'Checked In':
      return mode === 'delete' ? 'CHECKED_IN_DELETE_BLOCKED' : 'ALREADY_CHECKED_IN';
    case 'In Examination':
      return 'IN_EXAMINATION';
    case 'Closed':
      return 'COMPLETED';
    case 'Cancelled':
      return 'CANCELLED';
    case 'Rescheduled':
      return 'RESCHEDULED';
    case 'No-Show':
      return 'NO_SHOW';
    default:
      return mode === 'delete' ? 'CHECKED_IN_DELETE_BLOCKED' : 'ALREADY_CHECKED_IN';
  }
}

export function evaluateRescheduleEligibility(
  subject: AppointmentLifecycleSubject
): LifecycleActionEligibility {
  const normalized = normalizeAppointmentLifecycleStatus(subject.status, subject.clinicalStatus);
  if (!(LIFECYCLE_RESCHEDULABLE_STATUSES as readonly string[]).includes(normalized)) {
    return { allowed: false, reasonCode: getStatusBlockReason(normalized, 'reschedule') };
  }
  if (!subject.practitionerId || !subject.practitionerId.trim()) {
    return { allowed: false, reasonCode: 'MISSING_PRACTITIONER' };
  }
  return { allowed: true };
}

export function evaluateCancelEligibility(
  subject: AppointmentLifecycleSubject,
  actorScope: 'staff' | 'patient' = 'staff'
): LifecycleActionEligibility {
  const normalized = normalizeAppointmentLifecycleStatus(subject.status, subject.clinicalStatus);
  const allowedList: readonly string[] =
    actorScope === 'staff' ? STAFF_CANCELLABLE_STATUSES : ['Scheduled', 'Open'];

  if (!allowedList.includes(normalized)) {
    return { allowed: false, reasonCode: getStatusBlockReason(normalized, 'cancel') };
  }
  return { allowed: true };
}

function evaluateDeleteSafetyGuards(
  subject: AppointmentLifecycleSubject
): LifecycleActionEligibility | null {
  const isInvoiced =
    Boolean(subject.refSalesInvoice && subject.refSalesInvoice.trim()) ||
    subject.invoiced === 1 ||
    subject.invoiced === true;
  if (isInvoiced) {
    return { allowed: false, reasonCode: 'LINKED_INVOICE' };
  }

  const hasPaidAmount = typeof subject.paidAmount === 'number' && subject.paidAmount > 0;
  const isPaidStatus =
    subject.paymentStatus === 'Paid' || subject.paymentStatus === 'Partially Paid';
  if (hasPaidAmount || isPaidStatus) {
    return { allowed: false, reasonCode: 'HAS_PAYMENT' };
  }

  if (subject.paymentStatus === 'Under Review' || subject.hasPendingPaymentProof === true) {
    return { allowed: false, reasonCode: 'PENDING_PAYMENT_PROOF' };
  }

  if (subject.paymentStatus === 'Insurance') {
    return { allowed: false, reasonCode: 'INSURANCE_LINKED' };
  }

  if (subject.hasClinicalEncounter === true) {
    return { allowed: false, reasonCode: 'HAS_CLINICAL_ENCOUNTER' };
  }

  if (subject.hasVitals === true) {
    return { allowed: false, reasonCode: 'HAS_VITALS' };
  }

  if (typeof subject.completedAssessmentsCount === 'number' && subject.completedAssessmentsCount > 0) {
    return { allowed: false, reasonCode: 'HAS_COMPLETED_ASSESSMENTS' };
  }

  return null;
}

export function evaluateDeleteEligibility(
  subject: AppointmentLifecycleSubject
): LifecycleActionEligibility {
  const normalized = normalizeAppointmentLifecycleStatus(subject.status, subject.clinicalStatus);
  if (!(DELETABLE_STATUSES as readonly string[]).includes(normalized)) {
    return { allowed: false, reasonCode: getStatusBlockReason(normalized, 'delete') };
  }

  const blockedByGuard = evaluateDeleteSafetyGuards(subject);
  if (blockedByGuard) {
    return blockedByGuard;
  }

  return { allowed: true };
}

export function evaluateAppointmentLifecycleActions(
  subject: AppointmentLifecycleSubject
): AppointmentLifecycleActionsEvaluation {
  return {
    reschedule: evaluateRescheduleEligibility(subject),
    cancel: evaluateCancelEligibility(subject, 'staff'),
    delete: evaluateDeleteEligibility(subject),
    hasFinancialTrail: hasAppointmentFinancialTrail(subject),
  };
}
