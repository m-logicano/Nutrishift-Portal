import { describe, it, expect } from 'vitest';
import { calculateDayStatusSummaries } from '@/modules/appointments/domain/day-status-calculator';
import type { RangeBookedAppointment } from '@/modules/appointments/infrastructure/appointment.repo';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';

describe('Day Status Capacity Calculator (US3 Parity)', () => {
  const scheduleMap: Record<string, WorkingWindow[]> = {
    // 0 = Sunday, 1 = Monday, etc.
    Sunday: [{ fromTime: '09:00', toTime: '13:00' }], // 240 minutes
    Monday: [{ fromTime: '10:00', toTime: '12:00' }], // 120 minutes
    Tuesday: [], // off day / no schedule
  };

  it('calculates available status when doctor has working hours and no appointments', () => {
    const startDate = '2026-11-08'; // Sunday
    const endDate = '2026-11-08';
    const appointments: RangeBookedAppointment[] = [];

    const result = calculateDayStatusSummaries(startDate, endDate, appointments, (date) => {
      return date === '2026-11-08' ? scheduleMap['Sunday'] : [];
    });

    const day = result['2026-11-08'];
    expect(day).toBeDefined();
    expect(day.status).toBe('available');
    expect(day.totalClinicMinutes).toBe(240);
    expect(day.reservedMinutes).toBe(0);
    expect(day.freeMinutes).toBe(240);
    expect(day.totalAppointments).toBe(0);
    expect(day.reservedCount).toBe(0);
  });

  it('calculates partially_reserved status when doctor has appointments occupying a fraction of time', () => {
    const startDate = '2026-11-08'; // Sunday (240 mins)
    const endDate = '2026-11-08';
    const appointments: RangeBookedAppointment[] = [
      {
        id: 'APP-1',
        patientId: 'PAT-1',
        patientName: 'Omar',
        appointmentDate: '2026-11-08',
        appointmentTime: '09:00',
        durationMinutes: 30,
        status: 'Scheduled',
        serviceName: 'Consultation',
      },
      {
        id: 'APP-2',
        patientId: 'PAT-2',
        patientName: 'Mariam',
        appointmentDate: '2026-11-08',
        appointmentTime: '09:30',
        durationMinutes: 30,
        status: 'Checked In',
        serviceName: 'Consultation',
      },
    ];

    const result = calculateDayStatusSummaries(startDate, endDate, appointments, () => scheduleMap['Sunday']);

    const day = result['2026-11-08'];
    expect(day).toBeDefined();
    expect(day.status).toBe('partially_reserved');
    expect(day.totalClinicMinutes).toBe(240);
    expect(day.reservedMinutes).toBe(60);
    expect(day.freeMinutes).toBe(180);
    expect(day.totalAppointments).toBe(2);
    expect(day.reservedCount).toBe(2);
    expect(day.counts.scheduled).toBe(1);
    expect(day.counts.checkedIn).toBe(1);
  });

  it('calculates fully_reserved when booked minutes equal or exceed clinic minutes', () => {
    const startDate = '2026-11-09'; // Monday (120 mins)
    const endDate = '2026-11-09';
    const appointments: RangeBookedAppointment[] = [
      {
        id: 'APP-1',
        patientId: 'PAT-1',
        patientName: 'Ali',
        appointmentDate: '2026-11-09',
        appointmentTime: '10:00',
        durationMinutes: 60,
        status: 'Scheduled',
        serviceName: 'Surgery',
      },
      {
        id: 'APP-2',
        patientId: 'PAT-2',
        patientName: 'Mona',
        appointmentDate: '2026-11-09',
        appointmentTime: '11:00',
        durationMinutes: 60,
        status: 'Scheduled',
        serviceName: 'Consultation',
      },
    ];

    const result = calculateDayStatusSummaries(startDate, endDate, appointments, () => scheduleMap['Monday']);

    const day = result['2026-11-09'];
    expect(day).toBeDefined();
    expect(day.status).toBe('fully_reserved');
    expect(day.totalClinicMinutes).toBe(120);
    expect(day.reservedMinutes).toBe(120);
    expect(day.freeMinutes).toBe(0);
  });

  it('calculates no_schedule on off days', () => {
    const startDate = '2026-11-10'; // Tuesday (no schedule)
    const endDate = '2026-11-10';

    const result = calculateDayStatusSummaries(startDate, endDate, [], () => scheduleMap['Tuesday']);

    const day = result['2026-11-10'];
    expect(day).toBeDefined();
    expect(day.status).toBe('no_schedule');
    expect(day.totalClinicMinutes).toBe(0);
    expect(day.freeMinutes).toBe(0);
  });
});
