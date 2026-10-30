import { describe, it, expect } from 'vitest';
import {
  canCancelAppointment,
  canCheckInAppointment,
  canCloseAppointment,
  canRescheduleAppointment,
  canMarkNoShow,
  CANCELLABLE_STATUSES,
  CHECK_IN_STATUSES,
  CLOSABLE_STATUSES,
  ACTIVE_STATUSES,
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
    it('allows checking in Scheduled appointments', () => {
      expect(canCheckInAppointment('Scheduled')).toBe(true);
    });

    it('blocks checking in appointments that are Cancelled, Closed, or already Checked In', () => {
      expect(canCheckInAppointment('Cancelled')).toBe(false);
      expect(canCheckInAppointment('Closed')).toBe(false);
      expect(canCheckInAppointment('Checked In')).toBe(false);
      expect(canCheckInAppointment('Open')).toBe(false);
      expect(canCheckInAppointment('No-Show')).toBe(false);
    });
  });

  describe('canCloseAppointment', () => {
    it('allows closing Checked In, Scheduled, or Open appointments upon consultation completion', () => {
      expect(canCloseAppointment('Checked In')).toBe(true);
      expect(canCloseAppointment('Scheduled')).toBe(true);
      expect(canCloseAppointment('Open')).toBe(true);
    });

    it('blocks closing already Cancelled or No-Show appointments', () => {
      expect(canCloseAppointment('Cancelled')).toBe(false);
      expect(canCloseAppointment('No-Show')).toBe(false);
      expect(canCloseAppointment('Rescheduled')).toBe(false);
    });
  });

  describe('Active statuses definition', () => {
    it('identifies Scheduled and Checked In as active slots', () => {
      expect(ACTIVE_STATUSES).toContain('Scheduled');
      expect(ACTIVE_STATUSES).toContain('Checked In');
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

    it('blocks rescheduling Closed, Cancelled, or already Rescheduled appointments', () => {
      expect(canRescheduleAppointment('Closed')).toBe(false);
      expect(canRescheduleAppointment('Cancelled')).toBe(false);
      expect(canRescheduleAppointment('Rescheduled')).toBe(false);
    });
  });

  describe('canMarkNoShow', () => {
    it('allows marking unattended Scheduled or Checked In appointments as No-Show', () => {
      expect(canMarkNoShow('Scheduled')).toBe(true);
      expect(canMarkNoShow('Checked In')).toBe(true);
    });

    it('blocks marking Completed, Closed, or Cancelled appointments as No-Show', () => {
      expect(canMarkNoShow('Closed')).toBe(false);
      expect(canMarkNoShow('Cancelled')).toBe(false);
      expect(canMarkNoShow('No-Show')).toBe(false);
      expect(canMarkNoShow('Rescheduled')).toBe(false);
    });
  });
});
