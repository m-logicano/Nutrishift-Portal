import { describe, it, expect } from 'vitest';
import {
  detectPortalAppointmentPathway,
  isUpcomingPortalAppointment,
  partitionPortalAppointments,
} from '../portal-appointment-pathway';
import type { Appointment } from '@/modules/appointments/types';

function makeApt(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'APT-1',
    patientId: 'PAT-1',
    patientName: 'سارة أحمد',
    practitionerId: 'PRAC-1',
    practitionerName: 'د. محمود مصطفى',
    itemId: 'SVC-1',
    serviceName: 'متابعة تغذية علاجية',
    appointmentDate: '2026-12-24',
    appointmentTime: '14:00',
    durationMinutes: 30,
    status: 'Scheduled',
    ...overrides,
  };
}

describe('detectPortalAppointmentPathway', () => {
  const today = '2026-12-24';

  it('detects in_session when appointment is Checked In and flags missing vitals & Meet link', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          status: 'Checked In',
          googleMeetLink: 'https://meet.google.com/abc-defg-hij',
          assessmentUrl: 'https://forms.nutri-shift.com/t/abc',
        }),
      ],
      vitalSigns: [],
    });

    expect(state.stage).toBe('in_session');
    expect(state.daysUntilAppointment).toBe(0);
    expect(state.canJoinSession).toBe(true);
    expect(state.needsAssessment).toBe(true);
    expect(state.vitals.needsVitals).toBe(true);
    expect(state.vitals.hasFreshVitals).toBe(false);
  });

  it('marks vitals as already logged when a fresh vital exists within freshness window', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          status: 'Scheduled',
          appointmentDate: '2026-12-24',
        }),
      ],
      vitalSigns: [{ date: '2026-12-24', weight: 84.5 }],
    });

    expect(state.stage).toBe('in_session');
    expect(state.vitals.isLoggedToday).toBe(true);
    expect(state.vitals.hasFreshVitals).toBe(true);
    expect(state.vitals.needsVitals).toBe(false);
    expect(state.vitals.latestWeight).toBe(84.5);
  });

  it('detects upcoming appointment with exact daysUntil and flags stale vitals older than 7 days', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          status: 'Scheduled',
          appointmentDate: '2026-12-27',
        }),
      ],
      vitalSigns: [{ date: '2026-12-10', weight: 90 }],
    });

    expect(state.stage).toBe('upcoming');
    expect(state.daysUntilAppointment).toBe(3);
    expect(state.vitals.hasFreshVitals).toBe(false);
    expect(state.vitals.needsVitals).toBe(true);
    expect(state.vitals.latestWeight).toBe(90);
  });

  it('suppresses assessment prompt when pendingAssessment is already submitted', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          id: 'APT-200',
          status: 'Scheduled',
          appointmentDate: '2026-12-26',
          assessmentUrl: 'https://forms.nutri-shift.com/t/abc',
        }),
      ],
      vitalSigns: [{ date: '2026-12-23', weight: 81 }],
      pendingAssessment: {
        appointmentId: 'APT-200',
        assessmentUrl: 'https://forms.nutri-shift.com/t/abc',
        submittedAssessmentId: 'SUB-999',
      },
    });

    expect(state.stage).toBe('upcoming');
    expect(state.needsAssessment).toBe(false);
    expect(state.assessmentUrl).toBeNull();
    expect(state.vitals.needsVitals).toBe(false);
  });

  it('detects missed_no_show when there is no upcoming visit and a No-Show exists', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          id: 'APT-OLD',
          status: 'No-Show',
          appointmentDate: '2026-12-20',
        }),
      ],
      vitalSigns: [],
    });

    expect(state.stage).toBe('missed_no_show');
    expect(state.missedAppointment?.id).toBe('APT-OLD');
    expect(state.activeAppointment).toBeNull();
  });

  it('detects no_upcoming when patient has only closed/cancelled or empty appointments', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          id: 'APT-DONE',
          status: 'Closed',
          appointmentDate: '2026-12-15',
        }),
      ],
      vitalSigns: [{ date: '2026-12-22', weight: 78 }],
    });

    expect(state.stage).toBe('no_upcoming');
    expect(state.vitals.hasFreshVitals).toBe(true);
    expect(state.vitals.needsVitals).toBe(false);
  });

  it('ignores stale past-date Checked In and In Examination appointments', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          id: 'APT-STALE-CHECKIN',
          status: 'Checked In',
          appointmentDate: '2026-11-23',
        }),
        makeApt({
          id: 'APT-STALE-EXAM',
          status: 'In Examination',
          appointmentDate: '2026-11-24',
        }),
      ],
      vitalSigns: [],
    });

    expect(state.stage).toBe('no_upcoming');
    expect(state.activeAppointment).toBeNull();
  });

  it('treats today In Examination appointment as in_session', () => {
    const state = detectPortalAppointmentPathway({
      today,
      appointments: [
        makeApt({
          id: 'APT-TODAY-EXAM',
          status: 'In Examination',
          appointmentDate: today,
        }),
      ],
      vitalSigns: [],
    });

    expect(state.stage).toBe('in_session');
    expect(state.activeAppointment?.id).toBe('APT-TODAY-EXAM');
    expect(state.daysUntilAppointment).toBe(0);
  });
});

describe('isUpcomingPortalAppointment & partitionPortalAppointments', () => {
  const today = '2026-12-26';

  it('splits past-date active appointments into pastOrCancelled and sorts correctly', () => {
    const pastCheckedIn = makeApt({ id: 'P-CHK', status: 'Checked In', appointmentDate: '2026-11-23' });
    const pastOpen = makeApt({ id: 'P-OPEN', status: 'Open', appointmentDate: '2026-12-01' });
    const todayScheduled = makeApt({ id: 'U-TODAY', status: 'Scheduled', appointmentDate: '2026-12-26', appointmentTime: '15:00' });
    const futureExam = makeApt({ id: 'U-EXAM', status: 'In Examination', appointmentDate: '2026-12-26', appointmentTime: '10:00' });
    const futureScheduled = makeApt({ id: 'U-FUT', status: 'Scheduled', appointmentDate: '2026-12-30' });
    const cancelledFuture = makeApt({ id: 'P-CAN', status: 'Cancelled', appointmentDate: '2026-12-29' });

    expect(isUpcomingPortalAppointment(pastCheckedIn, today)).toBe(false);
    expect(isUpcomingPortalAppointment(pastOpen, today)).toBe(false);
    expect(isUpcomingPortalAppointment(todayScheduled, today)).toBe(true);
    expect(isUpcomingPortalAppointment(futureExam, today)).toBe(true);
    expect(isUpcomingPortalAppointment(cancelledFuture, today)).toBe(false);

    const { upcoming, pastOrCancelled } = partitionPortalAppointments(
      [pastCheckedIn, todayScheduled, futureScheduled, cancelledFuture, pastOpen, futureExam],
      today
    );

    expect(upcoming.map((a) => a.id)).toEqual(['U-EXAM', 'U-TODAY', 'U-FUT']);
    expect(pastOrCancelled.map((a) => a.id)).toEqual(['P-CAN', 'P-OPEN', 'P-CHK']);
  });
});
