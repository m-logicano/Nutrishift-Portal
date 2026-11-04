import { describe, it, expect } from 'vitest';
import {
  canCancelAppointment,
  canCheckInAppointment,
  canCloseAppointment,
  canRescheduleAppointment,
  canMarkNoShow,
  canAdmitToConsultation,
  CANCELLABLE_STATUSES,
  CHECK_IN_STATUSES,
  CLOSABLE_STATUSES,
  ACTIVE_STATUSES,
  ADMITTABLE_STATUSES,
  type AppointmentStatus,
} from '../src/modules/appointments/domain/appointment.types';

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
});
