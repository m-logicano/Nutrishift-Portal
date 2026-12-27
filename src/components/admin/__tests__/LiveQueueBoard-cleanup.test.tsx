import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

vi.mock('server-only', () => ({}));
vi.mock('@/actions/admin', () => ({
  updateAppointmentStatusAction: vi.fn(),
  getAppointmentsListAction: vi.fn(),
}));
vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => null,
}));
vi.mock('@/components/admin/PatientQuickCardModal', () => ({
  PatientQuickCardModal: () => null,
}));
vi.mock('@/components/admin/DoctorDailyStatusHeader', () => ({
  DoctorDailyStatusHeader: () => null,
}));
vi.mock('@/components/admin/queue/DoctorDutyTelemetryCard', () => ({
  DoctorDutyTelemetryCard: () => null,
}));
vi.mock('@/hooks/useClinicClock', () => ({
  useClinicClock: () => ({ nowMinutes: 600 }),
}));

import { LiveQueueBoard } from '../LiveQueueBoard';

const sampleAppointments: TodayAppointmentItem[] = [
  {
    id: 'APT-1',
    patientId: 'PAT-1',
    patientName: 'أحمد علي',
    practitionerId: 'DOC-1',
    practitionerName: 'د. محمود',
    appointmentDate: '2026-12-27',
    appointmentTime: '10:00:00',
    status: 'Checked In',
  },
  {
    id: 'APT-2',
    patientId: 'PAT-2',
    patientName: 'منى سعيد',
    practitionerId: 'DOC-1',
    practitionerName: 'د. محمود',
    appointmentDate: '2026-12-27',
    appointmentTime: '09:00:00',
    status: 'Closed',
  },
  {
    id: 'APT-3',
    patientId: 'PAT-3',
    patientName: 'كريم حسن',
    practitionerId: 'DOC-1',
    practitionerName: 'د. محمود',
    appointmentDate: '2026-12-27',
    appointmentTime: '09:30:00',
    status: 'No-Show',
  },
];

describe('LiveQueueBoard — Archive cleanup and KPI navigation', () => {
  it('removes the سجل اليوم section and links تم الكشف and الغياب KPI cards to filtered /admin/appointments', () => {
    const html = renderToStaticMarkup(
      <LiveQueueBoard
        initialAppointments={sampleAppointments}
        activePractitioners={[{ id: 'DOC-1', name: 'د. محمود', specialty: 'تغذية', active: true }]}
      />
    );

    expect(html).not.toContain('سجل اليوم');
    expect(html).not.toContain('لا توجد كشوفات مكتملة بعد');
    expect(html).not.toContain('لا توجد حالات غياب');
    expect(html).toContain('href="/admin/appointments?status=Closed"');
    expect(html).toContain('href="/admin/appointments?status=No-Show"');
    expect(html).toContain('في الكشف الطبي الآن');
    expect(html).toContain('قائمة الانتظار');
  });
});
