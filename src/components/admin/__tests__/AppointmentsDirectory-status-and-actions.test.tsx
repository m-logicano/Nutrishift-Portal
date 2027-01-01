import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ t: {}, locale: 'ar' }),
}));
vi.mock('@/actions/admin', () => ({
  getAppointmentsListAction: vi.fn(),
  updateAppointmentStatusAction: vi.fn(),
  updateConfirmationStatusAction: vi.fn(),
  getPatientQuickCardDataAction: vi.fn(),
  receptionCancelAppointmentAction: vi.fn(),
  receptionDeleteAppointmentAction: vi.fn(),
  receptionRescheduleAppointmentAction: vi.fn(),
}));
vi.mock('@/actions/catalog', () => ({
  getPatientPackageEntitlementsAction: vi.fn(),
  getCompositePackagesAction: vi.fn(),
}));
vi.mock('@/components/admin/ReceptionSlotGrid', () => ({
  ReceptionSlotGrid: () => null,
}));
vi.mock('@/components/assessments/AppointmentAssessmentsModal', () => ({
  AppointmentAssessmentsModal: () => null,
}));
vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => null,
}));
vi.mock('@/components/admin/FinancialPaymentControl', () => ({
  FinancialPaymentControl: () => null,
}));
vi.mock('@/components/ui/date-input', () => ({
  DateInput: () => null,
}));
vi.mock('@/components/ui/service-badge', () => ({
  ServiceBadge: () => <span>Service</span>,
}));

import {
  AppointmentsDirectory,
  shouldIgnoreRowClick,
} from '@/components/admin/AppointmentsDirectory';

const baseDefaults = {
  activePractitioners: [{ id: 'DOC-1', name: 'د. محمود', active: true }],
  consultationFees: { initialEGP: 300, followUpEGP: 150 },
  practitionerCustomizations: {},
} as unknown as ClinicDefaults;

function makeAppointment(overrides: Partial<TodayAppointmentItem>): TodayAppointmentItem {
  return {
    id: 'APT-1',
    patientId: 'PAT-1',
    patientName: 'مريض تجريبي',
    practitionerId: 'DOC-1',
    practitionerName: 'د. محمود',
    appointmentDate: '2026-11-12',
    appointmentTime: '10:00:00',
    status: 'Scheduled',
    confirmationStatus: 'Confirmed',
    paymentStatus: 'Paid',
    paidAmount: 300,
    ...overrides,
  };
}

describe('AppointmentsDirectory — Directory Actions, Status Deduplication & Completed Row Styling', () => {
  it('shows تسجيل الحضور for Scheduled rows and never renders إدخال للكشف or إنهاء الكشف', () => {
    const items = [
      makeAppointment({ id: 'APT-SCHED', status: 'Scheduled' }),
      makeAppointment({ id: 'APT-CHK', status: 'Checked In' }),
      makeAppointment({ id: 'APT-EXAM', status: 'In Examination' }),
      makeAppointment({ id: 'APT-DONE', status: 'Closed' }),
    ];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory initialAppointments={items} defaults={baseDefaults} />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.statusAction.checkInBtn);
    expect(html).not.toContain('إدخال للكشف');
    expect(html).not.toContain('إنهاء الكشف');
    expect(html).toContain(APPOINTMENTS_COPY.ar.dataDropdown.triggerLabel);
    expect(html).not.toContain('نماذج التقييم');
    expect(html).not.toContain('جاهز للإرسال');
  });

  it('renders each status label only in the الحالة column without duplicating it in الإجراء', () => {
    const items = [
      makeAppointment({ id: 'APT-DONE', status: 'Closed' }),
      makeAppointment({ id: 'APT-CANCEL', status: 'Cancelled' }),
      makeAppointment({ id: 'APT-NOSHOW', status: 'No-Show' }),
      makeAppointment({ id: 'APT-RESCHED', status: 'Rescheduled' }),
    ];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory initialAppointments={items} defaults={baseDefaults} />
    );

    const tbodyStart = html.indexOf('<tbody');
    const tbodyHtml = html.slice(tbodyStart);

    expect(tbodyHtml.match(/مكتمل/g)?.length).toBe(1);
    expect(tbodyHtml.match(/ملغي/g)?.length).toBe(1);
    expect(tbodyHtml.match(/لم يحضر/g)?.length).toBe(1);
    expect(tbodyHtml.match(/معاد جدولته/g)?.length).toBe(1);
    expect(tbodyHtml).not.toContain('غياب (لم يحضر)');
  });

  it('gives completed (Closed) appointments a distinct grey row background even when unconfirmed', () => {
    const items = [
      makeAppointment({
        id: 'APT-DONE-UNCONFIRMED',
        status: 'Closed',
        confirmationStatus: 'Unconfirmed',
      }),
    ];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory initialAppointments={items} defaults={baseDefaults} />
    );

    const tbodyStart = html.indexOf('<tbody');
    const tbodyHtml = html.slice(tbodyStart);
    const rowStart = tbodyHtml.indexOf('<tr');
    const rowTag = tbodyHtml.slice(rowStart, tbodyHtml.indexOf('>', rowStart) + 1);

    expect(rowTag).toContain('bg-slate-200/55');
    expect(rowTag).not.toContain('bg-amber-50/20');
  });

  it('does not render a duplicate حجز موعد button in the date filter toolbar even when onBookNewClick is provided', () => {
    const items = [makeAppointment({ id: 'APT-1', status: 'Scheduled' })];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory
        initialAppointments={items}
        defaults={baseDefaults}
        onBookNewClick={vi.fn()}
      />
    );

    expect(html).not.toContain('<span>حجز موعد</span>');
  });

  it('renders dedicated ⋮ lifecycle menu trigger, late-arrival حضر الآن for No-Show, and Rescheduled chip', () => {
    const items = [
      makeAppointment({ id: 'APT-SCHED', status: 'Scheduled' }),
      makeAppointment({ id: 'APT-NOSHOW', status: 'No-Show' }),
    ];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory initialAppointments={items} defaults={baseDefaults} />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.lifecycleActions.menuTriggerAria);
    expect(html).toContain(APPOINTMENTS_COPY.ar.lifecycleActions.lateArrivalBtn);
    expect(html).toContain(APPOINTMENTS_COPY.ar.directoryStatus.rescheduled);
  });

  it('respects initialStatusFilter="No-Show" and filters table rows accordingly', () => {
    const items = [
      makeAppointment({ id: 'APT-SCHED', status: 'Scheduled', patientName: 'مريض مجدول' }),
      makeAppointment({ id: 'APT-NOSHOW', status: 'No-Show', patientName: 'مريض غائب' }),
    ];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory
        initialAppointments={items}
        defaults={baseDefaults}
        initialStatusFilter="No-Show"
      />
    );

    const tbodyHtml = html.slice(html.indexOf('<tbody'));
    expect(tbodyHtml).toContain('مريض غائب');
    expect(tbodyHtml).not.toContain('مريض مجدول');
  });

  it('renders patient name as a new-tab profile link, marks row clickable, and displays discounted net fee with strikethrough gross', () => {
    const items = [
      makeAppointment({
        id: 'APT-DISC',
        patientId: 'PAT-DISC',
        patientName: 'سلمى أحمد',
        grossFee: 500,
        discountAmount: 150,
        netAmount: 350,
        paidAmount: 0,
        paymentStatus: 'Unpaid',
      }),
    ];

    const html = renderToStaticMarkup(
      <AppointmentsDirectory initialAppointments={items} defaults={baseDefaults} />
    );

    const tbodyHtml = html.slice(html.indexOf('<tbody'));
    const rowStart = tbodyHtml.indexOf('<tr');
    const rowTag = tbodyHtml.slice(rowStart, tbodyHtml.indexOf('>', rowStart) + 1);

    expect(rowTag).toContain('cursor-pointer');
    expect(tbodyHtml).toContain('href="/admin/patients/PAT-DISC"');
    expect(tbodyHtml).toContain('target="_blank"');
    expect(tbodyHtml).not.toContain('عرض بطاقة المريض: سلمى أحمد');
    expect(tbodyHtml).toContain('350 ج.م');
    expect(tbodyHtml).toContain('line-through');
    expect(tbodyHtml).toContain('>500<');
  });

  it('shouldIgnoreRowClick ignores interactive controls and portal targets outside the row', () => {
    const createTarget = (matchedSelector: string | null) =>
      ({
        closest: (selector: string) =>
          matchedSelector && selector.includes(matchedSelector) ? {} : null,
      }) as unknown as EventTarget;

    const cell = createTarget(null);
    const button = createTarget('button');
    const link = createTarget('a');
    const menuItem = createTarget('[role="menuitem"]');
    const portalNode = createTarget(null);
    const row = {
      contains: (node: Node | null) => node !== (portalNode as unknown as Node),
    };

    expect(shouldIgnoreRowClick({ target: cell, currentTarget: row })).toBe(false);
    expect(shouldIgnoreRowClick({ target: button, currentTarget: row })).toBe(true);
    expect(shouldIgnoreRowClick({ target: link, currentTarget: row })).toBe(true);
    expect(shouldIgnoreRowClick({ target: menuItem, currentTarget: row })).toBe(true);
    expect(shouldIgnoreRowClick({ target: portalNode, currentTarget: row })).toBe(true);
  });
});
