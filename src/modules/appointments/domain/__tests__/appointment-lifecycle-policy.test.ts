import { describe, it, expect } from 'vitest';
import {
  evaluateAppointmentLifecycleActions,
  evaluateCancelEligibility,
  evaluateDeleteEligibility,
  evaluateRescheduleEligibility,
  hasAppointmentFinancialTrail,
  normalizeAppointmentLifecycleStatus,
  type AppointmentLifecycleSubject,
} from '../appointment-lifecycle-policy';
import { validateAppointmentTransition } from '../appointment.types';

function makeSubject(overrides: Partial<AppointmentLifecycleSubject> = {}): AppointmentLifecycleSubject {
  return {
    status: 'Scheduled',
    clinicalStatus: null,
    practitionerId: 'DOC-1',
    paymentStatus: 'Unpaid',
    paidAmount: 0,
    refSalesInvoice: null,
    invoiced: 0,
    hasVitals: false,
    completedAssessmentsCount: 0,
    hasClinicalEncounter: false,
    hasPendingPaymentProof: false,
    ...overrides,
  };
}

describe('appointment-lifecycle-policy', () => {
  describe('normalizeAppointmentLifecycleStatus', () => {
    it('maps ERPNext No Show to No-Show and Checked In + In Examination to In Examination', () => {
      expect(normalizeAppointmentLifecycleStatus('No Show')).toBe('No-Show');
      expect(normalizeAppointmentLifecycleStatus('Checked In', 'In Examination')).toBe('In Examination');
      expect(normalizeAppointmentLifecycleStatus('Checked In', 'Waiting')).toBe('Checked In');
      expect(normalizeAppointmentLifecycleStatus('Open')).toBe('Open');
    });
  });

  describe('evaluateRescheduleEligibility', () => {
    it.each(['Open', 'Scheduled', 'No-Show'])('allows rescheduling from %s when practitionerId is present', (status) => {
      expect(evaluateRescheduleEligibility(makeSubject({ status }))).toEqual({ allowed: true });
    });

    it('blocks rescheduling when practitionerId is missing', () => {
      expect(evaluateRescheduleEligibility(makeSubject({ practitionerId: null }))).toEqual({
        allowed: false,
        reasonCode: 'MISSING_PRACTITIONER',
      });
    });

    it.each([
      ['Checked In', null, 'ALREADY_CHECKED_IN'],
      ['Checked In', 'In Examination', 'IN_EXAMINATION'],
      ['In Examination', null, 'IN_EXAMINATION'],
      ['Closed', null, 'COMPLETED'],
      ['Cancelled', null, 'CANCELLED'],
      ['Rescheduled', null, 'RESCHEDULED'],
    ] as const)('blocks rescheduling from %s (clinical=%s) with %s', (status, clinicalStatus, expected) => {
      expect(evaluateRescheduleEligibility(makeSubject({ status, clinicalStatus }))).toEqual({
        allowed: false,
        reasonCode: expected,
      });
    });
  });

  describe('evaluateCancelEligibility', () => {
    it.each(['Open', 'Scheduled', 'Checked In'])('allows staff to cancel %s', (status) => {
      expect(evaluateCancelEligibility(makeSubject({ status }), 'staff')).toEqual({ allowed: true });
    });

    it('restricts patient self-cancel to Open and Scheduled only', () => {
      expect(evaluateCancelEligibility(makeSubject({ status: 'Open' }), 'patient')).toEqual({ allowed: true });
      expect(evaluateCancelEligibility(makeSubject({ status: 'Scheduled' }), 'patient')).toEqual({ allowed: true });
      expect(evaluateCancelEligibility(makeSubject({ status: 'Checked In' }), 'patient')).toEqual({
        allowed: false,
        reasonCode: 'ALREADY_CHECKED_IN',
      });
    });

    it.each([
      ['In Examination', 'IN_EXAMINATION'],
      ['Closed', 'COMPLETED'],
      ['No-Show', 'NO_SHOW'],
      ['Cancelled', 'CANCELLED'],
      ['Rescheduled', 'RESCHEDULED'],
    ] as const)('blocks staff cancel from %s with %s', (status, expected) => {
      expect(evaluateCancelEligibility(makeSubject({ status }), 'staff')).toEqual({
        allowed: false,
        reasonCode: expected,
      });
    });
  });

  describe('evaluateDeleteEligibility', () => {
    it.each(['Open', 'Scheduled', 'No-Show', 'Cancelled'])(
      'allows hard delete for clean %s appointments',
      (status) => {
        expect(evaluateDeleteEligibility(makeSubject({ status }))).toEqual({ allowed: true });
      }
    );

    it.each([
      ['Checked In', null, 'CHECKED_IN_DELETE_BLOCKED'],
      ['Checked In', 'In Examination', 'IN_EXAMINATION'],
      ['In Examination', null, 'IN_EXAMINATION'],
      ['Closed', null, 'COMPLETED'],
      ['Rescheduled', null, 'RESCHEDULED'],
    ] as const)('blocks hard delete for status %s (clinical=%s) with %s', (status, clinicalStatus, expected) => {
      expect(evaluateDeleteEligibility(makeSubject({ status, clinicalStatus }))).toEqual({
        allowed: false,
        reasonCode: expected,
      });
    });

    it('enforces all hard-delete safety guards G1-G7', () => {
      expect(evaluateDeleteEligibility(makeSubject({ refSalesInvoice: 'SINV-001' }))).toEqual({
        allowed: false,
        reasonCode: 'LINKED_INVOICE',
      });
      expect(evaluateDeleteEligibility(makeSubject({ invoiced: 1 }))).toEqual({
        allowed: false,
        reasonCode: 'LINKED_INVOICE',
      });
      expect(evaluateDeleteEligibility(makeSubject({ paidAmount: 250 }))).toEqual({
        allowed: false,
        reasonCode: 'HAS_PAYMENT',
      });
      expect(evaluateDeleteEligibility(makeSubject({ paymentStatus: 'Paid' }))).toEqual({
        allowed: false,
        reasonCode: 'HAS_PAYMENT',
      });
      expect(evaluateDeleteEligibility(makeSubject({ paymentStatus: 'Partially Paid' }))).toEqual({
        allowed: false,
        reasonCode: 'HAS_PAYMENT',
      });
      expect(evaluateDeleteEligibility(makeSubject({ paymentStatus: 'Under Review' }))).toEqual({
        allowed: false,
        reasonCode: 'PENDING_PAYMENT_PROOF',
      });
      expect(evaluateDeleteEligibility(makeSubject({ hasPendingPaymentProof: true }))).toEqual({
        allowed: false,
        reasonCode: 'PENDING_PAYMENT_PROOF',
      });
      expect(evaluateDeleteEligibility(makeSubject({ paymentStatus: 'Insurance' }))).toEqual({
        allowed: false,
        reasonCode: 'INSURANCE_LINKED',
      });
      expect(evaluateDeleteEligibility(makeSubject({ hasClinicalEncounter: true }))).toEqual({
        allowed: false,
        reasonCode: 'HAS_CLINICAL_ENCOUNTER',
      });
      expect(evaluateDeleteEligibility(makeSubject({ hasVitals: true }))).toEqual({
        allowed: false,
        reasonCode: 'HAS_VITALS',
      });
      expect(evaluateDeleteEligibility(makeSubject({ completedAssessmentsCount: 2 }))).toEqual({
        allowed: false,
        reasonCode: 'HAS_COMPLETED_ASSESSMENTS',
      });
    });
  });

  describe('evaluateAppointmentLifecycleActions & financial trail', () => {
    it('flags financial trail correctly for invoice, paid amount, and insurance', () => {
      expect(hasAppointmentFinancialTrail(makeSubject())).toBe(false);
      expect(hasAppointmentFinancialTrail(makeSubject({ refSalesInvoice: 'SINV-1' }))).toBe(true);
      expect(hasAppointmentFinancialTrail(makeSubject({ paidAmount: 100 }))).toBe(true);
      expect(hasAppointmentFinancialTrail(makeSubject({ paymentStatus: 'Insurance' }))).toBe(true);
    });

    it('returns full evaluation bundle', () => {
      const result = evaluateAppointmentLifecycleActions(
        makeSubject({ status: 'Scheduled', paidAmount: 300, paymentStatus: 'Paid' })
      );
      expect(result.reschedule).toEqual({ allowed: true });
      expect(result.cancel).toEqual({ allowed: true });
      expect(result.delete).toEqual({ allowed: false, reasonCode: 'HAS_PAYMENT' });
      expect(result.hasFinancialTrail).toBe(true);
    });
  });

  describe('validateAppointmentTransition', () => {
    it('allows late arrival check-in from No-Show to Checked In', () => {
      expect(validateAppointmentTransition('No-Show', 'Checked In')).toEqual({ allowed: true });
    });
  });
});
