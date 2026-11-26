import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';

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

import { buildQuickBookingFormSuccessData } from '@/components/admin/QuickBookingForm';
import { BookingSuccessView, type BookingSuccessData } from '@/components/admin/BookingSuccessView';

const dummyDefaults = {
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

describe('QuickBookingForm & SuccessView Modality Parity', () => {
  it('buildQuickBookingFormSuccessData includes modality and meetingLink', () => {
    const data = buildQuickBookingFormSuccessData({
      res: {
        appointmentId: 'APT-100',
        queueToken: 2,
      },
      selectedPatient: {
        patientId: 'PAT-001',
        patientName: 'مريم علي',
        phone: '01012345678',
      },
      practitionerId: 'dr-mahmoud-mostafa',
      practitionerName: 'د. محمود مصطفى',
      selectedCatalogItemId: 'SRV-01',
      totalDurationMinutes: 30,
      selectedDate: '2026-11-20',
      selectedSlot: '11:00',
      branch: 'NutriShift Main Clinic',
      modality: 'Telehealth',
      meetingLink: 'https://meet.google.com/test-meet',
    });

    expect(data.modality).toBe('Telehealth');
    expect(data.meetingLink).toBe('https://meet.google.com/test-meet');
    expect(data.appointmentId).toBe('APT-100');
  });

  it('BookingSuccessView displays Telehealth badge and meeting link when modality is Telehealth', () => {
    const telehealthBooking: BookingSuccessData = {
      appointmentId: 'APT-TELE-01',
      patientId: 'PAT-001',
      patientName: 'أحمد محمود',
      practitionerId: 'dr-mahmoud-mostafa',
      practitionerName: 'د. محمود مصطفى',
      serviceId: 'SRV-01',
      serviceName: 'استشارة أونلاين',
      durationMinutes: 30,
      appointmentDate: '2026-11-20',
      scheduledTime: '12:00',
      paidAmount: 300,
      currency: 'EGP',
      branch: 'NutriShift Main Clinic',
      modality: 'Telehealth',
      meetingLink: 'https://meet.google.com/online-consult',
    };

    const html = renderToStaticMarkup(
      <BookingSuccessView
        booking={telehealthBooking}
        defaults={dummyDefaults}
        onBookAnother={vi.fn()}
      />
    );

    expect(html).toContain('استشارة أونلاين');
    expect(html).toContain('https://meet.google.com/online-consult');
  });
});
