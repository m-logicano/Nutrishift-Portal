import { describe, it, expect } from 'vitest';
import {
  canCancelAppointment,
  canCheckInAppointment,
  canCloseAppointment,
  canRescheduleAppointment,
  canMarkNoShow,
  canAdmitToConsultation,
  validateAppointmentTransition,
  ACTIVE_STATUSES,
  type AppointmentStatus,
} from '../src/modules/appointments/domain/appointment.types';
import { formatClinicDateTime, MARIADB_DATETIME_REGEX } from '../src/lib/timezone';
import { ErpAppointmentUpdatePayloadSchema } from '../specs/010-appointment-lifecycle-fix/contracts/appointment-lifecycle.contract';

describe('Appointment Lifecycle State Machine & Domain Guards', () => {
  describe('canCancelAppointment', () => {
    it('allows cancelling Scheduled and Open appointments', () => {
      expect(canCancelAppointment('Scheduled')).toBe(true);
      expect(canCancelAppointment('Open')).toBe(true);
    });

    it('blocks cancelling Checked In, In Progress, Closed, or already Cancelled appointments', () => {
      expect(canCancelAppointment('Checked In')).toBe(false);
      expect(canCancelAppointment('Closed')).toBe(false);
      expect(canCancelAppointment('Cancelled')).toBe(false);
      expect(canCancelAppointment('No-Show')).toBe(false);
      expect(canCancelAppointment('Rescheduled')).toBe(false);
    });
  });

  describe('canCheckInAppointment', () => {
    it('allows checking in Scheduled and Open appointments', () => {
      expect(canCheckInAppointment('Scheduled')).toBe(true);
      expect(canCheckInAppointment('Open')).toBe(true);
    });

    it('blocks checking in appointments that are Cancelled, Closed, or already Checked In', () => {
      expect(canCheckInAppointment('Cancelled')).toBe(false);
      expect(canCheckInAppointment('Closed')).toBe(false);
      expect(canCheckInAppointment('Checked In')).toBe(false);
      expect(canCheckInAppointment('In Examination')).toBe(false);
      expect(canCheckInAppointment('No-Show')).toBe(false);
    });
  });

  describe('canAdmitToConsultation', () => {
    it('allows admitting Checked In patients into consultation', () => {
      expect(canAdmitToConsultation('Checked In')).toBe(true);
    });

    it('blocks admitting patients directly from Scheduled or Cancelled', () => {
      expect(canAdmitToConsultation('Scheduled')).toBe(false);
      expect(canAdmitToConsultation('Cancelled')).toBe(false);
    });
  });

  describe('canCloseAppointment', () => {
    it('allows closing In Examination appointments upon examination completion', () => {
      expect(canCloseAppointment('In Examination')).toBe(true);
    });

    it('blocks closing Scheduled, Checked In, Cancelled or No-Show appointments before consultation', () => {
      expect(canCloseAppointment('Scheduled')).toBe(false);
      expect(canCloseAppointment('Checked In')).toBe(false);
      expect(canCloseAppointment('Cancelled')).toBe(false);
      expect(canCloseAppointment('No-Show')).toBe(false);
      expect(canCloseAppointment('Rescheduled')).toBe(false);
    });
  });

  describe('Active statuses definition', () => {
    it('identifies Scheduled, Checked In, and In Examination as active slots', () => {
      expect(ACTIVE_STATUSES).toContain('Scheduled');
      expect(ACTIVE_STATUSES).toContain('Checked In');
      expect(ACTIVE_STATUSES).toContain('In Examination');
      expect(ACTIVE_STATUSES).not.toContain('Cancelled');
      expect(ACTIVE_STATUSES).not.toContain('Closed');
    });
  });

  describe('canRescheduleAppointment', () => {
    it('allows rescheduling Scheduled, Open, and No-Show appointments', () => {
      expect(canRescheduleAppointment('Scheduled')).toBe(true);
      expect(canRescheduleAppointment('Open')).toBe(true);
      expect(canRescheduleAppointment('No-Show')).toBe(true);
    });

    it('blocks rescheduling Checked In, In Examination, or Closed appointments', () => {
      expect(canRescheduleAppointment('Checked In')).toBe(false);
      expect(canRescheduleAppointment('In Examination')).toBe(false);
      expect(canRescheduleAppointment('Closed')).toBe(false);
    });
  });

  describe('canMarkNoShow', () => {
    it('allows marking Scheduled or Checked In as No-Show', () => {
      expect(canMarkNoShow('Scheduled')).toBe(true);
      expect(canMarkNoShow('Checked In')).toBe(true);
    });

    it('blocks marking Closed or Cancelled as No-Show', () => {
      expect(canMarkNoShow('Closed')).toBe(false);
      expect(canMarkNoShow('Cancelled')).toBe(false);
    });
  });

  describe('Sequential Examination Lifecycle Progression', () => {
    it('validates the complete canonical flow: Scheduled -> Checked In -> In Examination -> Closed', () => {
      let currentStatus: AppointmentStatus = 'Scheduled';

      // Step 1: Reception Check-In
      expect(canCheckInAppointment(currentStatus)).toBe(true);
      currentStatus = 'Checked In';

      // Step 2: Admit to Examination Room
      expect(canAdmitToConsultation(currentStatus)).toBe(true);
      expect(canCloseAppointment(currentStatus)).toBe(false); // cannot close directly before examination
      currentStatus = 'In Examination';

      // Step 3: Complete Examination
      expect(canCloseAppointment(currentStatus)).toBe(true);
      currentStatus = 'Closed';

      // Terminal state
      expect(canCheckInAppointment(currentStatus)).toBe(false);
      expect(canAdmitToConsultation(currentStatus)).toBe(false);
      expect(canCloseAppointment(currentStatus)).toBe(false);
      expect(canCancelAppointment(currentStatus)).toBe(false);
    });

    it('blocks illegal transition skips', () => {
      // Skipping reception check-in directly to examination
      expect(canAdmitToConsultation('Scheduled')).toBe(false);
      expect(canAdmitToConsultation('Open')).toBe(false);

      // Skipping examination directly to closed from Scheduled
      expect(canCloseAppointment('Scheduled')).toBe(false);
      expect(canCloseAppointment('Open')).toBe(false);

      // Closing cancelled appointments
      expect(canCloseAppointment('Cancelled')).toBe(false);
    });
  });

  describe('validateAppointmentTransition', () => {
    it('allows valid progressive transitions: Scheduled -> Checked In -> In Examination -> Closed', () => {
      const step1 = validateAppointmentTransition('Scheduled', 'Checked In');
      expect(step1.allowed).toBe(true);

      const step2 = validateAppointmentTransition('Checked In', 'In Examination');
      expect(step2.allowed).toBe(true);

      const step3 = validateAppointmentTransition('In Examination', 'Closed');
      expect(step3.allowed).toBe(true);
    });

    it('blocks invalid forward skips with actionable Arabic error messages', () => {
      // Direct jump: Scheduled -> In Examination
      const skipCheckIn = validateAppointmentTransition('Scheduled', 'In Examination');
      expect(skipCheckIn.allowed).toBe(false);
      expect(skipCheckIn.errorReason).toBe('يجب تسجيل حضور المريض بالعيادة أولاً قبل إدخاله لغرفة الكشف.');

      // Direct jump: Scheduled -> Closed
      const skipToClosed = validateAppointmentTransition('Scheduled', 'Closed');
      expect(skipToClosed.allowed).toBe(false);
      expect(skipToClosed.errorReason).toBe('لا يمكن إنهاء الكشف قبل إدخال المريض لغرفة الكشف أولاً.');

      // Direct jump: Checked In -> Closed without doctor examination
      const checkedInToClosed = validateAppointmentTransition('Checked In', 'Closed');
      expect(checkedInToClosed.allowed).toBe(false);
      expect(checkedInToClosed.errorReason).toBe('لا يمكن إنهاء الكشف قبل إدخال المريض لغرفة الكشف أولاً.');
    });

    it('allows valid recovery / revert transitions', () => {
      // In Examination back to Checked In (e.g. consultation paused or patient waiting outside)
      const revertToCheckedIn = validateAppointmentTransition('In Examination', 'Checked In');
      expect(revertToCheckedIn.allowed).toBe(true);

      // Checked In back to Scheduled (reception mistake)
      const revertToScheduled = validateAppointmentTransition('Checked In', 'Scheduled');
      expect(revertToScheduled.allowed).toBe(true);
    });

    it('blocks modifications to terminal statuses (Closed and Cancelled)', () => {
      const editClosed = validateAppointmentTransition('Closed', 'Scheduled');
      expect(editClosed.allowed).toBe(false);
      expect(editClosed.errorReason).toBe('لا يمكن تعديل حالة موعد مكتمل ومغلق بالفعل.');

      const editCancelled = validateAppointmentTransition('Cancelled', 'Checked In');
      expect(editCancelled.allowed).toBe(false);
      expect(editCancelled.errorReason).toBe('لا يمكن تعديل حالة موعد ملغي مسبقاً.');
    });

    it('allows no-op transitions when target equals current', () => {
      expect(validateAppointmentTransition('Scheduled', 'Scheduled').allowed).toBe(true);
      expect(validateAppointmentTransition('Checked In', 'Checked In').allowed).toBe(true);
    });
  });

  describe('MariaDB ERPNext Datetime & Dual-Field Payload Invariants', () => {
    it('formats clinic datetime strictly as YYYY-MM-DD HH:mm:ss without ISO "T" or "Z"', () => {
      const formatted = formatClinicDateTime(new Date('2026-11-04T01:37:54.462Z'));
      expect(formatted).toMatch(MARIADB_DATETIME_REGEX);
      expect(formatted).not.toContain('T');
      expect(formatted).not.toContain('Z');
      expect(formatted).toHaveLength(19);
    });

    it('validates check-in payload passes ErpAppointmentUpdatePayloadSchema', () => {
      const checkInPayload = {
        status: 'Checked In',
        custom_clinical_status: 'Waiting',
        custom_check_in_timestamp: formatClinicDateTime(),
      };
      const result = ErpAppointmentUpdatePayloadSchema.safeParse(checkInPayload);
      expect(result.success).toBe(true);
    });

    it('validates examination admission payload maintains standard status and updates custom_clinical_status', () => {
      const inExamPayload = {
        status: 'Checked In',
        custom_clinical_status: 'In Examination',
      };
      const result = ErpAppointmentUpdatePayloadSchema.safeParse(inExamPayload);
      expect(result.success).toBe(true);
    });

    it('rejects ISO-8601 timestamps containing "T" or "Z" in ErpAppointmentUpdatePayloadSchema', () => {
      const invalidPayload = {
        status: 'Checked In',
        custom_clinical_status: 'Waiting',
        custom_check_in_timestamp: '2026-11-04T01:37:54.462Z',
      };
      const result = ErpAppointmentUpdatePayloadSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });
  });
});
