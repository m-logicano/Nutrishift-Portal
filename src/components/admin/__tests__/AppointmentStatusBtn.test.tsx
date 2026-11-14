import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

vi.mock('server-only', () => ({}));
vi.mock('@/actions/admin', () => ({
  updateAppointmentStatusAction: vi.fn(),
}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ t: {}, locale: 'ar' }),
}));

import { AppointmentStatusBtn } from '@/components/admin/AppointmentStatusBtn';
import { AppointmentStatusBadge } from '@/components/admin/AppointmentStatusBadge';

describe('AppointmentStatusBtn — Reception Check-In Scope & Duplicate Badge Guard', () => {
  it('renders تسجيل الحضور only for Scheduled and Open appointments, never إدخال للكشف or إنهاء الكشف', () => {
    for (const status of ['Scheduled', 'Open']) {
      const html = renderToStaticMarkup(
        <AppointmentStatusBtn appointmentId="APT-1" currentStatus={status} showStatusBadge={false} />
      );
      expect(html).toContain(APPOINTMENTS_COPY.ar.statusAction.checkInBtn);
      expect(html).not.toContain('إدخال للكشف');
      expect(html).not.toContain('إنهاء الكشف');
    }
  });

  it('never renders إدخال للكشف or إنهاء الكشف for Checked In or In Examination', () => {
    for (const status of ['Checked In', 'In Examination']) {
      const html = renderToStaticMarkup(
        <AppointmentStatusBtn appointmentId="APT-1" currentStatus={status} />
      );
      expect(html).not.toContain('إدخال للكشف');
      expect(html).not.toContain('إنهاء الكشف');
      expect(html).not.toContain(APPOINTMENTS_COPY.ar.statusAction.checkInBtn);
    }
  });

  it('renders nothing when showStatusBadge is false for all non-check-in statuses', () => {
    const nonActionable = ['Checked In', 'In Examination', 'Closed', 'Cancelled', 'No-Show', 'Rescheduled'];
    for (const status of nonActionable) {
      const html = renderToStaticMarkup(
        <AppointmentStatusBtn
          appointmentId="APT-1"
          currentStatus={status}
          showStatusBadge={false}
        />
      );
      expect(html).toBe('');
    }
  });

  it('renders status badges when showStatusBadge defaults to true (dashboard overview)', () => {
    const cases: Array<[string, string]> = [
      ['Checked In', APPOINTMENTS_COPY.ar.directoryStatus.checkedIn],
      ['In Examination', APPOINTMENTS_COPY.ar.directoryStatus.inExamination],
      ['Closed', APPOINTMENTS_COPY.ar.directoryStatus.closed],
      ['Cancelled', APPOINTMENTS_COPY.ar.directoryStatus.cancelled],
      ['No-Show', APPOINTMENTS_COPY.ar.directoryStatus.noShow],
      ['Rescheduled', APPOINTMENTS_COPY.ar.directoryStatus.rescheduled],
    ];

    for (const [status, expectedLabel] of cases) {
      const html = renderToStaticMarkup(
        <AppointmentStatusBtn appointmentId="APT-1" currentStatus={status} />
      );
      expect(html).toContain(expectedLabel);
    }
  });

  it('AppointmentStatusBadge renders localized labels for all directory statuses including Rescheduled', () => {
    const html = renderToStaticMarkup(<AppointmentStatusBadge status="Rescheduled" />);
    expect(html).toContain(APPOINTMENTS_COPY.ar.directoryStatus.rescheduled);
  });
});
