import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { AppointmentFinancialSnapshot, PatientQuickCardData } from '@/modules/billing/types';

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
}));
vi.mock('@/actions/catalog', () => ({
  getPatientPackageEntitlementsAction: vi.fn(),
  getCompositePackagesAction: vi.fn(),
}));
vi.mock('@/components/assessments/AssessmentLinkActions', () => ({
  AssessmentLinkActions: () => null,
}));
vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => null,
}));
vi.mock('@/components/admin/FinancialPaymentControl', () => ({
  FinancialPaymentControl: () => null,
}));
vi.mock('@/components/admin/AppointmentStatusBtn', () => ({
  AppointmentStatusBtn: () => null,
}));
vi.mock('@/components/ui/date-input', () => ({
  DateInput: () => null,
}));
vi.mock('@/components/ui/service-badge', () => ({
  ServiceBadge: () => null,
}));

import * as DirectoryModule from '@/components/admin/AppointmentsDirectory';
import * as QuickCardModule from '@/components/admin/PatientQuickCardModal';

describe('AppointmentsDirectory & PatientQuickCardModal — Presets & Payment Sync (T023)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2026-11-11 22:05 UTC === 2026-11-12 00:05 Africa/Cairo
    vi.setSystemTime(new Date('2026-11-11T22:05:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('computeDirectoryPresetDateRange computes today, tomorrow, and week presets in Africa/Cairo after midnight UTC', () => {
    expect(DirectoryModule.computeDirectoryPresetDateRange('today')).toEqual({
      date: '2026-11-12',
    });
    expect(DirectoryModule.computeDirectoryPresetDateRange('tomorrow')).toEqual({
      date: '2026-11-13',
    });
    expect(DirectoryModule.computeDirectoryPresetDateRange('week')).toEqual({
      fromDate: '2026-11-12',
      toDate: '2026-11-19',
    });
    expect(DirectoryModule.computeDirectoryPresetDateRange('custom', '2026-11-20')).toEqual({
      date: '2026-11-20',
    });
  });

  it('applyDirectoryPaymentReceipt updates financial fields and sets confirmationStatus to Confirmed when Paid', () => {
    const applyDirectoryPaymentReceipt = (
      DirectoryModule as unknown as {
        applyDirectoryPaymentReceipt?: (
          items: TodayAppointmentItem[],
          appointmentId: string,
          receipt: AppointmentFinancialSnapshot
        ) => TodayAppointmentItem[];
      }
    ).applyDirectoryPaymentReceipt;

    expect(applyDirectoryPaymentReceipt).toBeTypeOf('function');
    if (!applyDirectoryPaymentReceipt) return;

    const initial: TodayAppointmentItem[] = [
      {
        id: 'APT-1',
        patientId: 'PAT-1',
        patientName: 'Nour',
        practitionerId: 'DOC-1',
        practitionerName: 'Dr. Mahmoud',
        appointmentDate: '2026-11-12',
        appointmentTime: '14:00:00',
        status: 'Scheduled',
        paidAmount: 0,
        paymentStatus: 'Unpaid',
        confirmationStatus: 'Unconfirmed',
      } as TodayAppointmentItem,
    ];

    const paidReceipt: AppointmentFinancialSnapshot = {
      serviceFeeGross: 50,
      discountType: 'none',
      discountValue: 0,
      discountAmount: 0,
      netAmount: 50,
      paidAmount: 50,
      remainingBalance: 0,
      currency: 'EGP',
      paymentStatus: 'Paid',
      paymentMode: 'Cash',
    };

    const next = applyDirectoryPaymentReceipt(initial, 'APT-1', paidReceipt);
    expect(next[0]?.paidAmount).toBe(50);
    expect(next[0]?.paymentStatus).toBe('Paid');
    expect(next[0]?.paymentMode).toBe('Cash');
    expect(next[0]?.confirmationStatus).toBe('Confirmed');

    const partialReceipt: AppointmentFinancialSnapshot = {
      ...paidReceipt,
      paidAmount: 25,
      remainingBalance: 25,
      paymentStatus: 'Partially Paid',
    };

    const partialNext = applyDirectoryPaymentReceipt(initial, 'APT-1', partialReceipt);
    expect(partialNext[0]?.paymentStatus).toBe('Partially Paid');
    expect(partialNext[0]?.confirmationStatus).toBe('Unconfirmed');
  });

  it('applyQuickCardPaymentReceipt updates financial snapshot and applies incremental payment delta to lifetimeStats', () => {
    const applyQuickCardPaymentReceipt = (
      QuickCardModule as unknown as {
        applyQuickCardPaymentReceipt?: (
          data: PatientQuickCardData,
          receipt: AppointmentFinancialSnapshot
        ) => { updatedData: PatientQuickCardData; collectedDelta: number };
      }
    ).applyQuickCardPaymentReceipt;

    expect(applyQuickCardPaymentReceipt).toBeTypeOf('function');
    if (!applyQuickCardPaymentReceipt) return;

    const cardData = {
      patientId: 'PAT-1',
      patientName: 'elhedya site',
      lifetimeStats: {
        totalVisitsCount: 2,
        totalSpendEGP: 40,
        outstandingBalanceEGP: 60,
        hasOutstandingDebt: true,
        missedOrCancelledCount: 0,
      },
      currentAppointment: {
        appointmentId: 'APT-1',
        status: 'Scheduled',
        financial: {
          serviceFeeGross: 100,
          discountType: 'none',
          discountValue: 0,
          discountAmount: 0,
          netAmount: 100,
          paidAmount: 40,
          remainingBalance: 60,
          currency: 'EGP',
          paymentStatus: 'Partially Paid',
          paymentMode: 'Cash',
        },
      },
    } as unknown as PatientQuickCardData;

    const cumulativeReceipt: AppointmentFinancialSnapshot = {
      serviceFeeGross: 100,
      discountType: 'none',
      discountValue: 0,
      discountAmount: 0,
      netAmount: 100,
      paidAmount: 100,
      remainingBalance: 0,
      currency: 'EGP',
      paymentStatus: 'Paid',
      paymentMode: 'Cash',
    };

    const { updatedData, collectedDelta } = applyQuickCardPaymentReceipt(
      cardData,
      cumulativeReceipt
    );

    expect(collectedDelta).toBe(60);
    expect(updatedData.currentAppointment?.financial).toEqual(cumulativeReceipt);
    expect(updatedData.lifetimeStats.totalSpendEGP).toBe(100);
    expect(updatedData.lifetimeStats.outstandingBalanceEGP).toBe(0);
    expect(updatedData.lifetimeStats.hasOutstandingDebt).toBe(false);
  });

  it('resolveQuickCardPaymentBadge maps Free, Partially Paid, Insurance, Under Review, Refunded, Paid, and Unpaid accurately', () => {
    const resolveQuickCardPaymentBadge = QuickCardModule.resolveQuickCardPaymentBadge;
    expect(resolveQuickCardPaymentBadge('Paid').showCollectAction).toBe(false);
    expect(resolveQuickCardPaymentBadge('Free').showCollectAction).toBe(false);
    expect(resolveQuickCardPaymentBadge('Free').label).toContain('مجاني');
    expect(resolveQuickCardPaymentBadge('Partially Paid').showCollectAction).toBe(true);
    expect(resolveQuickCardPaymentBadge('Partially Paid').label).toContain('جزئياً');
    expect(resolveQuickCardPaymentBadge('Insurance').label).toContain('تأمين');
    expect(resolveQuickCardPaymentBadge('Under Review').showCollectAction).toBe(false);
    expect(resolveQuickCardPaymentBadge('Unpaid').showCollectAction).toBe(true);
  });
});
