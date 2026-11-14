import { describe, it, expect } from 'vitest';
import {
  computeDoctorShiftTelemetry,
  resolveActiveShiftWindow,
} from './doctor-shift-telemetry';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

describe('computeDoctorShiftTelemetry (Parity with mdiprove-local VisitQueueData)', () => {
  const baseAppointments: TodayAppointmentItem[] = [
    {
      id: 'APT-1',
      patientId: 'PAT-101',
      patientName: 'أحمد محمود',
      practitionerId: 'dr-mahmoud',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-05',
      appointmentTime: '09:00',
      status: 'Closed',
      examinationStartTime: '2026-11-05 09:30:00',
      examinationEndTime: '2026-11-05 09:48:00', // 18 minutes duration
      confirmationStatus: 'Confirmed',
    },
    {
      id: 'APT-2',
      patientId: 'PAT-102',
      patientName: 'سارة إبراهيم',
      practitionerId: 'dr-mahmoud',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-05',
      appointmentTime: '09:30',
      status: 'In Examination',
      examinationStartTime: '2026-11-05 09:50:00',
      checkInTimestamp: '2026-11-05 09:15:00',
      confirmationStatus: 'Confirmed',
    },
    {
      id: 'APT-3',
      patientId: 'PAT-103',
      patientName: 'خالد عبد الله',
      practitionerId: 'dr-mahmoud',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-05',
      appointmentTime: '10:00',
      status: 'Checked In',
      checkInTimestamp: '2026-11-05 09:40:00',
      confirmationStatus: 'Confirmed',
    },
    {
      id: 'APT-4',
      patientId: 'PAT-104',
      patientName: 'منى يوسف',
      practitionerId: 'dr-mahmoud',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-05',
      appointmentTime: '10:30',
      status: 'Checked In',
      checkInTimestamp: '2026-11-05 09:55:00',
      confirmationStatus: 'Unconfirmed',
    },
  ];

  it('computes working schedule bounds, doctor delay, and first exam time accurately', () => {
    const telemetry = computeDoctorShiftTelemetry({
      appointments: baseAppointments,
      practitionerId: 'dr-mahmoud',
      practitionerName: 'د. محمود مصطفى',
      nowMinutes: 10 * 60 + 5, // 10:05 AM
      scheduleBounds: {
        schedStart: '09:00',
        schedEnd: '13:00',
      },
    });

    // Schedule bounds
    expect(telemetry.schedStart).toBe('09:00');
    expect(telemetry.schedStartFormatted).toBe('9:00 ص');
    expect(telemetry.schedEnd).toBe('13:00');
    expect(telemetry.schedEndFormatted).toBe('1:00 م');

    // First exam started at 09:30 (scheduled was 09:00) -> 30 minutes delay
    expect(telemetry.firstExamStarted).toBe(true);
    expect(telemetry.firstExamStartTime).toBe('09:30');
    expect(telemetry.firstExamStartTimeFormatted).toBe('9:30 ص');
    expect(telemetry.doctorDelayMinutes).toBe(30);
    expect(telemetry.doctorDelayFormatted).toBe('+30 د تأخير');
    expect(telemetry.isDelayed).toBe(true);

    // Average visit duration from closed visit (09:48 - 09:30 = 18m)
    expect(telemetry.averageVisitDurationMinutes).toBe(18);
    expect(telemetry.completedVisitsCount).toBe(1);

    // Operational status
    expect(telemetry.status).toBe('in_examination');
    expect(telemetry.statusLabel).toBe('مستمر في الكشف');

    // Patient flow
    expect(telemetry.currentPatientInExam?.patientName).toBe('سارة إبراهيم');
    expect(telemetry.nextPatient?.patientName).toBe('خالد عبد الله');
    expect(telemetry.nextPatient?.slotAfterDelayFormatted).toBe('10:30 ص'); // 10:00 + 30m
    expect(telemetry.afterNextPatient?.patientName).toBe('منى يوسف');

    // Counts
    expect(telemetry.totalBooked).toBe(4);
    expect(telemetry.waitingCount).toBe(2);
    expect(telemetry.inClinicCount).toBe(3); // In Exam + 2 Checked In
    expect(telemetry.completedCount).toBe(1);
    expect(telemetry.remainingCount).toBe(3);
  });

  it('handles waiting_for_first_exam status when shift started but no exam begun', () => {
    const freshAppointments: TodayAppointmentItem[] = [
      {
        id: 'APT-1',
        patientId: 'PAT-1',
        patientName: 'مريض تجريبي',
        practitionerId: 'dr-mahmoud',
        practitionerName: 'د. محمود',
        appointmentDate: '2026-11-05',
        appointmentTime: '09:00',
        status: 'Checked In',
        checkInTimestamp: '2026-11-05 08:50:00',
      },
    ];

    const telemetry = computeDoctorShiftTelemetry({
      appointments: freshAppointments,
      practitionerId: 'dr-mahmoud',
      practitionerName: 'د. محمود',
      nowMinutes: 9 * 60 + 20, // 09:20 AM (20m past scheduled start)
      scheduleBounds: {
        schedStart: '09:00',
        schedEnd: '13:00',
      },
    });

    expect(telemetry.firstExamStarted).toBe(false);
    expect(telemetry.firstExamStartTime).toBeNull();
    expect(telemetry.status).toBe('waiting_for_first_exam');
    expect(telemetry.statusLabel).toBe('في انتظار بدء أول كشف');
    expect(telemetry.doctorDelayMinutes).toBe(20);
    expect(telemetry.doctorDelayFormatted).toBe('+20 د تأخير');
    expect(telemetry.currentPatientInExam).toBeNull();
    expect(telemetry.nextPatient?.patientName).toBe('مريض تجريبي');
  });

  it('handles shift_ended when all patients are closed', () => {
    const finishedAppointments: TodayAppointmentItem[] = [
      {
        id: 'APT-1',
        patientId: 'PAT-1',
        patientName: 'مريض 1',
        practitionerId: 'dr-mahmoud',
        practitionerName: 'د. محمود',
        appointmentDate: '2026-11-05',
        appointmentTime: '09:00',
        status: 'Closed',
        examinationStartTime: '2026-11-05 09:00:00',
        examinationEndTime: '2026-11-05 09:20:00',
      },
    ];

    const telemetry = computeDoctorShiftTelemetry({
      appointments: finishedAppointments,
      practitionerId: 'dr-mahmoud',
      nowMinutes: 13 * 60,
      scheduleBounds: {
        schedStart: '09:00',
        schedEnd: '13:00',
      },
    });

    expect(telemetry.status).toBe('shift_ended');
    expect(telemetry.statusLabel).toBe('انتهى الدوام');
    expect(telemetry.remainingCount).toBe(0);
    expect(telemetry.completedCount).toBe(1);
  });

  it('uses examinationStartTime (not checkInTimestamp) for currentPatientInExam entry time and elapsed duration', () => {
    const examAppointments: TodayAppointmentItem[] = [
      {
        id: 'APT-EXAM-CUR',
        patientId: 'PAT-200',
        patientName: 'elhedya site',
        practitionerId: 'dr-mahmoud',
        practitionerName: 'د. محمود مصطفى',
        appointmentDate: '2026-11-11',
        appointmentTime: '16:00',
        checkInTimestamp: '2026-11-11 13:36:00',
        examinationStartTime: '2026-11-11 21:00:00',
        status: 'In Examination',
      },
    ];

    const telemetry = computeDoctorShiftTelemetry({
      appointments: examAppointments,
      practitionerId: 'dr-mahmoud',
      nowMinutes: 21 * 60 + 1, // 9:01 PM
      scheduleBounds: {
        schedStart: '09:00',
        schedEnd: '23:59',
      },
    });

    expect(telemetry.currentPatientInExam?.entryTimeFormatted).toBe('9:00 م');
    expect(telemetry.currentPatientInExam?.durationElapsedMinutes).toBe(1);
    expect(telemetry.currentPatientInExam?.isMissingEntryTime).toBe(false);
  });

  it('resolves the currently active window across split shifts without collapsing 01:00-05:00 with 09:00-23:59', () => {
    const splitWindows = [
      { fromTime: '01:00', toTime: '05:00', periodName: 'فجر' },
      { fromTime: '09:00', toTime: '23:59', periodName: 'رئيسية' },
    ];

    const activeEvening = resolveActiveShiftWindow(splitWindows, 21 * 60 + 1);
    expect(activeEvening).toEqual({
      schedStart: '09:00',
      schedEnd: '23:59',
      activeWindowIndex: 1,
      resolutionReason: 'active_now',
    });

    const beforeEvening = resolveActiveShiftWindow(splitWindows, 7 * 60 + 30);
    expect(beforeEvening).toEqual({
      schedStart: '09:00',
      schedEnd: '23:59',
      activeWindowIndex: 1,
      resolutionReason: 'next_upcoming',
    });

    const midnightClosing = resolveActiveShiftWindow(
      [{ fromTime: '18:00', toTime: '00:00' }],
      23 * 60 + 30
    );
    expect(midnightClosing).toEqual({
      schedStart: '18:00',
      schedEnd: '00:00',
      activeWindowIndex: 0,
      resolutionReason: 'active_now',
    });
  });

  it('scopes split-shift telemetry at 21:01 to active evening window and ignores completed dawn visits', () => {
    const splitWindows = [
      { fromTime: '01:00', toTime: '05:00', periodName: 'فجر' },
      { fromTime: '20:45', toTime: '23:59', periodName: 'مسائية' },
    ];

    const mixedDayAppointments: TodayAppointmentItem[] = [
      {
        id: 'APT-DAWN',
        patientId: 'PAT-D1',
        patientName: 'مريض فجر',
        practitionerId: 'dr-mahmoud',
        practitionerName: 'د. محمود مصطفى',
        appointmentDate: '2026-11-11',
        appointmentTime: '01:00',
        status: 'Closed',
        examinationStartTime: '2026-11-11 01:05:00',
        examinationEndTime: '2026-11-11 01:25:00',
      },
      {
        id: 'APT-EVE',
        patientId: 'PAT-E1',
        patientName: 'elhedya site',
        practitionerId: 'dr-mahmoud',
        practitionerName: 'د. محمود مصطفى',
        appointmentDate: '2026-11-11',
        appointmentTime: '21:00',
        checkInTimestamp: '2026-11-11 20:40:00',
        status: 'Checked In',
      },
    ];

    const telemetry = computeDoctorShiftTelemetry({
      appointments: mixedDayAppointments,
      practitionerId: 'dr-mahmoud',
      nowMinutes: 21 * 60 + 1, // 21:01 -> 16m past 20:45 window start
      scheduleWindows: splitWindows,
    });

    expect(telemetry.schedStart).toBe('20:45');
    expect(telemetry.schedEnd).toBe('23:59');
    expect(telemetry.firstExamStarted).toBe(false);
    expect(telemetry.firstExamStartTime).toBeNull();
    expect(telemetry.doctorDelayMinutes).toBe(16);
    expect(telemetry.doctorDelayFormatted).toBe('+16 د تأخير');
    expect(telemetry.status).toBe('waiting_for_first_exam');
  });
});
