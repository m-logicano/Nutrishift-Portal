import { describe, it, expect } from 'vitest';
import { detectLeaveCollisions, type CandidateAppointment } from '@/modules/roster/domain/leave-collision';
import { calculateDayStatusSummaries } from '@/modules/appointments/domain/day-status-calculator';

describe('Leave Collision Detector & Availability Blocker', () => {
  const mockAppointments: CandidateAppointment[] = [
    {
      id: 'APT-101',
      practitionerId: 'HPRAC-0001',
      patientName: 'أحمد محمود',
      patientPhone: '01000000001',
      appointmentDate: '2026-11-18',
      appointmentTime: '11:00',
      serviceName: 'كشف تغذية علاجية',
      status: 'Open',
    },
    {
      id: 'APT-102',
      practitionerId: 'HPRAC-0001',
      patientName: 'مريم علي',
      patientPhone: '01000000002',
      appointmentDate: '2026-11-18',
      appointmentTime: '12:00',
      serviceName: 'متابعة أسبوعية',
      status: 'Scheduled',
    },
    {
      id: 'APT-103',
      practitionerId: 'HPRAC-0002', // Different doctor
      patientName: 'سارة طارق',
      patientPhone: '01000000003',
      appointmentDate: '2026-11-18',
      appointmentTime: '13:00',
      status: 'Open',
    },
    {
      id: 'APT-104',
      practitionerId: 'HPRAC-0001',
      patientName: 'هاني فريد',
      patientPhone: '01000000004',
      appointmentDate: '2026-11-18',
      appointmentTime: '14:00',
      status: 'Cancelled', // Cancelled
    },
  ];

  it('detects collisions accurately for the target practitioner and dates', () => {
    const res = detectLeaveCollisions(
      'HPRAC-0001',
      '2026-11-18',
      '2026-11-18',
      mockAppointments
    );

    expect(res.hasCollisions).toBe(true);
    expect(res.collisionCount).toBe(2);
    expect(res.affectedAppointments.map((a) => a.appointmentId)).toEqual(['APT-101', 'APT-102']);
  });

  it('returns no collisions when appointments are outside the date range', () => {
    const res = detectLeaveCollisions(
      'HPRAC-0001',
      '2026-11-20',
      '2026-11-21',
      mockAppointments
    );

    expect(res.hasCollisions).toBe(false);
    expect(res.collisionCount).toBe(0);
  });

  it('day status calculator marks day as on_leave when isOnLeave option is true', () => {
    const daySummaries = calculateDayStatusSummaries(
      '2026-11-18',
      '2026-11-18',
      [],
      () => [{ fromTime: '10:00', toTime: '18:00' }],
      {
        isOnLeave: (date) => date === '2026-11-18',
      }
    );

    expect(daySummaries['2026-11-18'].status).toBe('on_leave');
  });
});
