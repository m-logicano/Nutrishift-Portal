import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import type { Appointment } from '@/modules/appointments/types';

vi.mock('@/actions/appointments', () => ({
  cancelAppointmentAction: vi.fn(),
  rescheduleAppointmentAction: vi.fn(),
  getAvailableSlotsAction: vi.fn(),
  acquireSlotLeaseAction: vi.fn(),
  releaseSlotLeaseAction: vi.fn(),
}));

import { AppointmentsWidget } from '../AppointmentsWidget';

function buildApt(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'APT-001',
    patientId: 'PAT-001',
    patientName: 'إبراهيم أحمد',
    practitionerId: 'dr-mahmoud',
    practitionerName: 'د. محمود مصطفى',
    itemId: 'SRV-CONSULT',
    serviceName: 'استشارة تغذية علاجية',
    appointmentDate: '2026-12-26',
    appointmentTime: '14:00:00',
    durationMinutes: 30,
    status: 'Scheduled',
    queueToken: 4,
    ...overrides,
  };
}

describe('AppointmentsWidget — Live prop sync & Open status', () => {
  it('renders newly added appointments passed via updated props immediately', () => {
    const firstRender = renderToStaticMarkup(
      <AppointmentsWidget appointments={[]} encounters={[]} today="2026-12-26" />
    );
    expect(firstRender).toContain('لا توجد مواعيد قادمة مجدولة حالياً.');

    const secondRender = renderToStaticMarkup(
      <AppointmentsWidget
        appointments={[buildApt({ id: 'APT-NEW-99', serviceName: 'كشف متابعة فوري' })]}
        encounters={[]}
        today="2026-12-26"
      />
    );
    expect(secondRender).toContain('كشف متابعة فوري');
    expect(secondRender).toContain('د. محمود مصطفى');
    expect(secondRender).toContain('#4');
  });

  it('shows appointments with status Open in the Upcoming section rather than Past/Cancelled', () => {
    const html = renderToStaticMarkup(
      <AppointmentsWidget
        appointments={[
          buildApt({ id: 'APT-OPEN-1', status: 'Open', serviceName: 'جلسة تقييم أولية' }),
        ]}
        encounters={[]}
        today="2026-12-26"
      />
    );

    expect(html).toContain('جلسة تقييم أولية');
    expect(html).not.toContain('لا توجد مواعيد قادمة مجدولة حالياً.');
    expect(html).not.toContain('المواعيد السابقة والملغاة');
  });

  it('moves past-date active appointments to Past/Cancelled with overdue badges and no assessment CTA', () => {
    const html = renderToStaticMarkup(
      <AppointmentsWidget
        appointments={[
          buildApt({
            id: 'APT-PAST-CHK',
            status: 'Checked In',
            appointmentDate: '2026-11-23',
            serviceName: 'كشف حضور قديم',
            assessmentUrl: 'https://forms.nutri-shift.com/t/old-link',
          }),
          buildApt({
            id: 'APT-PAST-SCH',
            status: 'Scheduled',
            appointmentDate: '2026-11-23',
            serviceName: 'كشف انتظار قديم',
            assessmentUrl: 'https://forms.nutri-shift.com/t/old-link-2',
          }),
        ]}
        encounters={[]}
        today="2026-12-26"
      />
    );

    expect(html).toContain('لا توجد مواعيد قادمة مجدولة حالياً.');
    expect(html).toContain('المواعيد السابقة والملغاة');
    expect(html).toContain('تم تسجيل الحضور (منتهي)');
    expect(html).toContain('في الانتظار (منتهي)');
    expect(html).toContain('إعادة جدولة الآن');
    expect(html).not.toContain('old-link');
    expect(html).not.toContain('إلغاء الموعد');
  });

  it('supports English locale rendering with LTR layout and localized controls', () => {
    const html = renderToStaticMarkup(
      <AppointmentsWidget
        appointments={[buildApt({ serviceName: 'Initial Nutrition Consultation' })]}
        encounters={[]}
        today="2026-12-26"
        locale="en"
        onBookNew={vi.fn()}
      />
    );

    expect(html).toContain('dir="ltr"');
    expect(html).toContain('Appointments &amp; Medical Consultations');
    expect(html).toContain('Book New Appointment');
    expect(html).toContain('Cancel Appointment');
    expect(html).toContain('Reschedule');
  });
});
