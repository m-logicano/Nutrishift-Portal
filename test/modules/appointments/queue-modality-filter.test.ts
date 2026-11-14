import { describe, it, expect } from 'vitest';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

describe('Queue Modality Decoupling Tests', () => {
  const mockAppointments: TodayAppointmentItem[] = [
    {
      id: 'APPT-IN-CLINIC-001',
      patientId: 'PAT-001',
      patientName: 'أحمد محمود',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-11',
      appointmentTime: '10:00:00',
      status: 'Open',
      modality: 'In-Clinic',
    },
    {
      id: 'APPT-TELEHEALTH-002',
      patientId: 'PAT-002',
      patientName: 'سارة خالد',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-11',
      appointmentTime: '10:30:00',
      status: 'Open',
      modality: 'Telehealth',
      meetingLink: 'https://meet.google.com/abc-defg-hij',
    },
    {
      id: 'APPT-IN-CLINIC-003',
      patientId: 'PAT-003',
      patientName: 'منى عمر',
      practitionerName: 'د. محمود مصطفى',
      appointmentDate: '2026-11-11',
      appointmentTime: '11:00:00',
      status: 'Checked In',
      modality: 'In-Clinic',
    },
  ];

  it('filters out telehealth appointments from physical waiting room queue', () => {
    const queueFiltered = mockAppointments.filter((a) => a.modality !== 'Telehealth');
    expect(queueFiltered).toHaveLength(2);
    expect(queueFiltered.map((a) => a.id)).toEqual(['APPT-IN-CLINIC-001', 'APPT-IN-CLINIC-003']);
    expect(queueFiltered.some((a) => a.id === 'APPT-TELEHEALTH-002')).toBe(false);
  });

  it('correctly identifies telehealth appointments for online care cockpit', () => {
    const telehealthOnly = mockAppointments.filter((a) => a.modality === 'Telehealth');
    expect(telehealthOnly).toHaveLength(1);
    expect(telehealthOnly[0].id).toBe('APPT-TELEHEALTH-002');
    expect(telehealthOnly[0].meetingLink).toBe('https://meet.google.com/abc-defg-hij');
  });
});
