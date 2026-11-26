import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ t: { reception: {} }, locale: 'ar' }),
}));
vi.mock('@/actions/admin', () => ({
  receptionBookAppointmentAction: vi.fn(),
  receptionCancelAppointmentAction: vi.fn(),
  receptionRescheduleAppointmentAction: vi.fn(),
  createWalkInPatientAction: vi.fn(),
}));
vi.mock('@/actions/catalog', () => ({
  getCatalogItemsAction: vi.fn(),
  getPatientPackageEntitlementsAction: vi.fn(),
}));
vi.mock('@/components/admin/ReceptionSlotGrid', () => ({
  ReceptionSlotGrid: () => null,
}));
vi.mock('@/components/assessments/AssessmentLinkActions', () => ({
  AssessmentLinkActions: () => null,
}));
vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => null,
}));
vi.mock('@/components/admin/QuickPatientCreateDialog', () => ({
  QuickPatientCreateDialog: () => null,
  validateEgyptianPhone: vi.fn(),
}));
vi.mock('@/components/admin/FinancialPaymentControl', () => ({
  FinancialPaymentControl: () => null,
}));
vi.mock('@/components/admin/patients/FamilyAccountSelector', () => ({
  FamilyAccountSelector: () => null,
}));

import { BookingSuccessView, type BookingSuccessData } from '@/components/admin/BookingSuccessView';
import * as QuickDialogModule from '@/components/admin/QuickAppointmentDialog';
import * as QuickFormModule from '@/components/admin/QuickBookingForm';

const baseDefaults = {
  branches: [
    {
      id: 'br_main',
      code: 'MDI',
      nameAr: 'NutriShift Main Clinic',
      nameEn: 'NutriShift Main Clinic',
      isPrimary: true,
      isActive: true,
      phone: '',
      addressStreet: '',
      city: 'Cairo',
      state: 'Cairo',
      workingDays: [0, 1, 2, 3, 4],
      workingHoursStart: '09:00',
      workingHoursEnd: '21:00',
      examinationRooms: [],
    },
  ],
  defaultAppointmentDurationMinutes: 15,
} as unknown as ClinicDefaults;

const failedSnapshot: AppointmentFinancialSnapshot = {
  serviceFeeGross: 50,
  discountType: 'none',
  discountValue: 0,
  discountAmount: 0,
  netAmount: 50,
  paidAmount: 0,
  remainingBalance: 50,
  currency: 'EGP',
  paymentStatus: 'Unpaid',
  paymentMode: 'Cash',
};

const warningBooking: BookingSuccessData = {
  appointmentId: 'APT-2026-059',
  queueToken: 2,
  patientId: 'PAT-001',
  patientName: 'elhedya site',
  practitionerId: 'DOC-1',
  practitionerName: 'د. محمود مصطفى',
  serviceId: 'SVC-FOLLOWUP',
  serviceName: 'متابعة تغذية أولى',
  durationMinutes: 15,
  serviceType: 'follow_up',
  appointmentDate: '2026-11-12',
  scheduledTime: '14:00',
  paidAmount: 0,
  currency: 'EGP',
  branch: 'NutriShift Main Clinic',
  financialSnapshot: failedSnapshot,
  paymentWarning: 'ERPNext API Error [417]: Due Date cannot be before Posting Date',
};

describe('Reception Booking Payment Warning UI (US2)', () => {
  it('BookingSuccessView renders paymentWarning banner, 0 EGP paid, unpaid status, and collect CTA when collection fails', () => {
    const html = renderToStaticMarkup(
      <BookingSuccessView
        booking={warningBooking}
        defaults={baseDefaults}
        onViewDirectory={vi.fn()}
        onBookAnother={vi.fn()}
      />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.bookingPaymentWarning.title);
    expect(html).toContain('ERPNext API Error [417]: Due Date cannot be before Posting Date');
    expect(html).toContain('0 EGP');
    expect(html).toContain(APPOINTMENTS_COPY.ar.bookingPaymentWarning.collectRetryHint);
    expect(html).not.toContain('مسدد بالكامل');
  });

  it('QuickAppointmentDialog confirmation panel renders warning alert and 0 EGP when paymentWarning is present', () => {
    const QuickBookingConfirmationPanel = (
      QuickDialogModule as unknown as {
        QuickBookingConfirmationPanel?: React.ComponentType<{
          result: BookingSuccessData;
          locale: 'ar' | 'en';
          onBookAnother: () => void;
          onClose: () => void;
          onReviewInDirectory?: () => void;
        }>;
      }
    ).QuickBookingConfirmationPanel;

    expect(QuickBookingConfirmationPanel).toBeTypeOf('function');
    if (!QuickBookingConfirmationPanel) return;

    const html = renderToStaticMarkup(
      <QuickBookingConfirmationPanel
        result={warningBooking}
        locale="ar"
        onBookAnother={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.bookingPaymentWarning.title);
    expect(html).toContain(APPOINTMENTS_COPY.ar.bookingPaymentWarning.unpaidBadge);
    expect(html).toContain('ERPNext API Error [417]: Due Date cannot be before Posting Date');
    expect(html).toContain('0 EGP');
    expect(html).toContain(APPOINTMENTS_COPY.ar.bookingPaymentWarning.closeAndCollectHint);
    expect(html).not.toContain('مسدد بالكامل');
  });

  it('QuickBookingForm & QuickAppointmentDialog mappers forward server paidAmount=0 and paymentWarning (never local effectiveFee=50)', () => {
    const buildQuickBookingFormSuccessData = (
      QuickFormModule as unknown as {
        buildQuickBookingFormSuccessData?: (input: Record<string, unknown>) => BookingSuccessData;
      }
    ).buildQuickBookingFormSuccessData;

    expect(buildQuickBookingFormSuccessData).toBeTypeOf('function');
    if (!buildQuickBookingFormSuccessData) return;

    const mapped = buildQuickBookingFormSuccessData({
      res: {
        appointmentId: 'APT-2026-059',
        queueToken: 2,
        serviceName: 'متابعة تغذية أولى',
        scheduledTime: '14:00',
        paidAmount: 0,
        currency: 'EGP',
        financialSnapshot: failedSnapshot,
        paymentWarning: 'ERPNext API Error [417]: Due Date cannot be before Posting Date',
      },
      selectedPatient: {
        patientId: 'PAT-001',
        patientName: 'elhedya site',
      },
      practitionerId: 'DOC-1',
      practitionerName: 'د. محمود مصطفى',
      selectedCatalogItemId: 'SVC-FOLLOWUP',
      totalDurationMinutes: 15,
      selectedDate: '2026-11-12',
      selectedSlot: '14:00',
      branch: 'NutriShift Main Clinic',
    });

    expect(mapped.paidAmount).toBe(0);
    expect(mapped.paymentWarning).toBe('ERPNext API Error [417]: Due Date cannot be before Posting Date');
    expect(mapped.financialSnapshot?.paymentStatus).toBe('Unpaid');
  });
});
