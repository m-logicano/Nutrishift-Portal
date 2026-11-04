import { describe, it, expect } from 'vitest';
import { computeShiftMetrics } from '@/modules/admin/shift-metrics';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

function createMockAppointment(overrides: Partial<TodayAppointmentItem> = {}): TodayAppointmentItem {
  return {
    id: 'APP-TEST-001',
    patientId: 'PAT-001',
    patientName: 'Test Patient',
    practitionerId: 'Dr. Mahmoud',
    practitionerName: 'د. محمود مصطفى',
    appointmentDate: '2026-11-02',
    appointmentTime: '10:00:00',
    status: 'Scheduled',
    confirmationStatus: 'Unconfirmed',
    ...overrides,
  };
}

describe('computeShiftMetrics', () => {
  it('returns zeros and finished shift message for empty appointments array', () => {
    const metrics = computeShiftMetrics([], 'Dr. Mahmoud', 30);
    expect(metrics).toEqual({
      totalBooked: 0,
      confirmed: 0,
      inClinic: 0,
      completed: 0,
      remaining: 0,
      estFinishTime: 'انتهى الدوام ✓',
    });
  });

  it('counts only non-Cancelled as totalBooked', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', status: 'Scheduled' }),
      createMockAppointment({ id: '2', status: 'Checked In' }),
      createMockAppointment({ id: '3', status: 'In Examination' }),
      createMockAppointment({ id: '4', status: 'Closed' }),
      createMockAppointment({ id: '5', status: 'No-Show' }),
      createMockAppointment({ id: '6', status: 'Cancelled' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.totalBooked).toBe(5);
  });

  it('counts Paid appointments as confirmed even when confirmationStatus is Unconfirmed', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', confirmationStatus: 'Confirmed', paymentStatus: 'Unpaid' }),
      createMockAppointment({ id: '2', confirmationStatus: 'Unconfirmed', paymentStatus: 'Paid' }),
      createMockAppointment({ id: '3', confirmationStatus: 'Unconfirmed', paymentStatus: 'Unpaid' }),
      createMockAppointment({ id: '4', confirmationStatus: 'Declined', paymentStatus: 'Unpaid' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.confirmed).toBe(2);
  });

  it('counts Checked In and In Examination as inClinic', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', status: 'Scheduled' }),
      createMockAppointment({ id: '2', status: 'Checked In' }),
      createMockAppointment({ id: '3', status: 'In Examination' }),
      createMockAppointment({ id: '4', status: 'Closed' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.inClinic).toBe(2);
  });

  it('calculates completed appointments correctly', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', status: 'Closed' }),
      createMockAppointment({ id: '2', status: 'Closed' }),
      createMockAppointment({ id: '3', status: 'Scheduled' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.completed).toBe(2);
  });

  it('remaining equals inClinic count (waiting + inExam)', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', status: 'Checked In' }),
      createMockAppointment({ id: '2', status: 'In Examination' }),
      createMockAppointment({ id: '3', status: 'Scheduled' }),
      createMockAppointment({ id: '4', status: 'Closed' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.remaining).toBe(2);
  });

  it('estFinishTime is "انتهى الدوام ✓" when remaining is 0', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', status: 'Closed' }),
      createMockAppointment({ id: '2', status: 'No-Show' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.remaining).toBe(0);
    expect(metrics.estFinishTime).toBe('انتهى الدوام ✓');
  });

  it('estFinishTime is formatted as time string when remaining > 0', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', status: 'Checked In' }),
    ];
    const metrics = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metrics.remaining).toBe(1);
    expect(metrics.estFinishTime).toBeTruthy();
    expect(metrics.estFinishTime).not.toBe('انتهى الدوام ✓');
  });

  it('filters by practitionerId correctly (matching ID or Name) and supports "all"', () => {
    const appts: TodayAppointmentItem[] = [
      createMockAppointment({ id: '1', practitionerId: 'Dr. Mahmoud', practitionerName: 'د. محمود' }),
      createMockAppointment({ id: '2', practitionerId: 'Dr. Nada', practitionerName: 'د. ندى' }),
    ];
    const metricsMahmoud = computeShiftMetrics(appts, 'Dr. Mahmoud', 30);
    expect(metricsMahmoud.totalBooked).toBe(1);

    const metricsAll = computeShiftMetrics(appts, 'all', 30);
    expect(metricsAll.totalBooked).toBe(2);
  });
});
