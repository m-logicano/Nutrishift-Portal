import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  canRescheduleAppointment,
  canMarkNoShow,
} from '../src/modules/appointments/domain/appointment.types';
import { processEndOfDayNoShows } from '../src/modules/appointments/application/process-no-shows.job';
import { erpnext } from '../src/lib/erpnext/client';
import { logAudit } from '../src/lib/audit/logger';

// Mock dependencies
vi.mock('../src/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../src/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/lib/queue/client', () => ({
  getNotificationQueue: vi.fn().mockReturnValue({
    add: vi.fn().mockResolvedValue({ id: 'mock-notif-job' }),
  }),
  getAppointmentQueue: vi.fn().mockReturnValue({
    add: vi.fn().mockResolvedValue({ id: 'mock-appt-job' }),
  }),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

describe('Reschedule & No-Show Domain Logic and End-of-Day Processing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Domain Rules', () => {
    it('canRescheduleAppointment accepts Scheduled, Open, and No-Show statuses', () => {
      expect(canRescheduleAppointment('Scheduled')).toBe(true);
      expect(canRescheduleAppointment('Open')).toBe(true);
      expect(canRescheduleAppointment('No-Show')).toBe(true);
      expect(canRescheduleAppointment('Closed')).toBe(false);
      expect(canRescheduleAppointment('Cancelled')).toBe(false);
      expect(canRescheduleAppointment('Rescheduled')).toBe(false);
    });

    it('canMarkNoShow permits only unattended active statuses', () => {
      expect(canMarkNoShow('Scheduled')).toBe(true);
      expect(canMarkNoShow('Checked In')).toBe(true);
      expect(canMarkNoShow('Closed')).toBe(false);
      expect(canMarkNoShow('Cancelled')).toBe(false);
      expect(canMarkNoShow('No-Show')).toBe(false);
    });
  });

  describe('processEndOfDayNoShows Job', () => {
    it('finds unattended appointments and transitions them to No-Show with audit trail', async () => {
      const mockAppointments = [
        {
          name: 'APT-001',
          patient: 'PAT-100',
          patient_name: 'أحمد علي',
          practitioner: 'PRAC-001',
          appointment_date: '2026-10-30',
          appointment_time: '11:00:00',
          status: 'Scheduled',
        },
        {
          name: 'APT-002',
          patient: 'PAT-200',
          patient_name: 'سارة محمد',
          practitioner: 'PRAC-001',
          appointment_date: '2026-10-30',
          appointment_time: '12:00:00',
          status: 'Checked In',
        },
      ];

      vi.mocked(erpnext.get).mockResolvedValueOnce(mockAppointments as never);
      vi.mocked(erpnext.put).mockResolvedValue({ name: 'APT-001', status: 'No-Show' } as never);

      const result = await processEndOfDayNoShows('2026-10-30', 'test-runner');

      expect(result.processedCount).toBe(2);
      expect(result.appointmentIds).toEqual(['APT-001', 'APT-002']);

      // Verifies ERPNext put called for each
      expect(erpnext.put).toHaveBeenCalledTimes(2);
      expect(erpnext.put).toHaveBeenCalledWith(
        '/api/resource/Patient Appointment/APT-001',
        expect.anything(),
        expect.objectContaining({ status: 'No-Show' })
      );

      // Verifies audit logging called for each
      expect(logAudit).toHaveBeenCalledTimes(2);
      expect(logAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'appointment.no_show',
          targetId: 'APT-001',
        })
      );
    });

    it('gracefully handles empty days with 0 candidates', async () => {
      vi.mocked(erpnext.get).mockResolvedValueOnce([] as never);

      const result = await processEndOfDayNoShows('2026-10-30');

      expect(result.processedCount).toBe(0);
      expect(result.appointmentIds).toEqual([]);
      expect(erpnext.put).not.toHaveBeenCalled();
      expect(logAudit).not.toHaveBeenCalled();
    });
  });
});
