import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';

const mockReplace = vi.fn();
const mockPush = vi.fn();
let mockLocale: 'ar' | 'en' = 'ar';
let mockSearchParams = new URLSearchParams();

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, refresh: vi.fn() }),
  usePathname: () => '/admin/appointments',
  useSearchParams: () => mockSearchParams,
}));
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({
    locale: mockLocale,
    t: {
      reception: {
        deskTitle: mockLocale === 'ar' ? 'مكتب الاستقبال' : 'Reception Desk',
        quickAppointmentBtn: mockLocale === 'ar' ? 'حجز سريع' : 'Quick Appointment',
        tabDirectory: mockLocale === 'ar' ? 'جدول المواعيد' : 'Schedule',
        tabCalendar: mockLocale === 'ar' ? 'التقويم' : 'Calendar',
        tabBooking: mockLocale === 'ar' ? 'استمارة الحجز' : 'Booking Form',
      },
    },
  }),
}));
vi.mock('@/actions/admin', () => ({
  getAppointmentsListAction: vi.fn(),
}));
vi.mock('../AppointmentsDirectory', () => ({
  AppointmentsDirectory: () => <div data-testid="directory-view" />,
}));
vi.mock('../AppointmentsCalendarView', () => ({
  AppointmentsCalendarView: () => <div data-testid="calendar-view" />,
}));
vi.mock('../QuickBookingForm', () => ({
  QuickBookingForm: () => <div data-testid="booking-view" />,
}));
vi.mock('../QuickAppointmentDialog', () => ({
  QuickAppointmentDialog: () => null,
}));
vi.mock('../PublicBookingShareCard', () => ({
  PublicBookingShareCard: () => null,
}));

import { AppointmentsDeskManager } from '../AppointmentsDeskManager';
import { NewAppointmentBookingView } from '../appointments/NewAppointmentBookingView';

const minimalDefaults = {
  activePractitioners: [],
  practitionerServices: {},
} as unknown as ClinicDefaults;

describe('AppointmentsDeskManager — Header Booking Actions & Separate New Booking Route', () => {
  beforeEach(() => {
    mockLocale = 'ar';
    mockSearchParams = new URLSearchParams();
    mockReplace.mockClear();
    mockPush.mockClear();
  });

  it('links the highlighted gold regular appointment button to /admin/appointments/new and hides the duplicate booking tab', () => {
    const html = renderToStaticMarkup(
      <AppointmentsDeskManager defaults={minimalDefaults} initialAppointments={[]} />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.desk.regularAppointmentBtn);
    expect(html).toContain(APPOINTMENTS_COPY.ar.desk.quickAppointmentBtn);
    expect(html).toContain(`href="${APPOINTMENTS_CONFIG.routes.adminNewBooking}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('from-amber-500');
    expect(html).toContain('ring-amber-400/50');
    expect(html).not.toContain('استمارة الحجز');
  });

  it('renders the English labels when locale is en', () => {
    mockLocale = 'en';
    const html = renderToStaticMarkup(
      <AppointmentsDeskManager defaults={minimalDefaults} initialAppointments={[]} />
    );

    expect(html).toContain(APPOINTMENTS_COPY.en.desk.regularAppointmentBtn);
    expect(html).toContain(APPOINTMENTS_COPY.en.desk.quickAppointmentBtn);
    expect(html).toContain(`href="${APPOINTMENTS_CONFIG.routes.adminNewBooking}"`);
  });

  it('falls back to the directory view when tab=booking is passed in the URL', () => {
    mockSearchParams = new URLSearchParams('tab=booking');
    const html = renderToStaticMarkup(
      <AppointmentsDeskManager defaults={minimalDefaults} initialAppointments={[]} />
    );

    expect(html).toContain('data-testid="directory-view"');
    expect(html).not.toContain('data-testid="booking-view"');
  });

  it('renders NewAppointmentBookingView with a back link to /admin/appointments and the full booking form', () => {
    const html = renderToStaticMarkup(
      <NewAppointmentBookingView defaults={minimalDefaults} />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.desk.newBookingPageTitle);
    expect(html).toContain(APPOINTMENTS_COPY.ar.desk.backToDeskBtn);
    expect(html).toContain(`href="${APPOINTMENTS_CONFIG.routes.adminDesk}"`);
    expect(html).toContain('data-testid="booking-view"');
  });
});
