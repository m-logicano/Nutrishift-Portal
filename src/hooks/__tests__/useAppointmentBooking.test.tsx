import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAppointmentBooking } from '../useAppointmentBooking';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';

const mockGetCatalogItemsAction = vi.fn();
const mockReceptionBookAppointmentAction = vi.fn();

vi.mock('@/actions/catalog', () => ({
  getCatalogItemsAction: () => mockGetCatalogItemsAction(),
}));

vi.mock('@/actions/admin', () => ({
  receptionBookAppointmentAction: (input: unknown) => mockReceptionBookAppointmentAction(input),
}));

describe('useAppointmentBooking Hook Harness', () => {
  const dummyDefaults = {
    branches: [
      {
        id: 'br_main',
        code: 'MDI',
        nameAr: 'Main Clinic',
        nameEn: 'Main Clinic',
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
    appointmentBufferMinutes: 5,
    autoConfirmOnlineBookings: true,
    activePractitioners: [
      { id: 'dr-mahmoud-mostafa', name: 'د. محمود مصطفى', specialty: 'تغذية علاجية', active: true },
    ],
    practitionerServices: {},
    consultationFees: {
      initialEGP: 350,
      followUpEGP: 200,
      vipEGP: 500,
    },
    paymentMethods: ['Cash', 'Credit Card'],
  } as unknown as ClinicDefaults;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCatalogItemsAction.mockResolvedValue({
      success: true,
      items: [
        {
          id: 'srv-consult',
          item_name: 'كشف استشارة',
          item_code: 'CONS-01',
          service_type: 'consultation',
          duration_minutes: 20,
          standard_rate_egp: 400,
          is_active: true,
        },
      ],
    });
  });

  function TestHarness() {
    const booking = useAppointmentBooking({
      defaults: dummyDefaults,
    });

    return (
      <div data-testid="harness">
        <span id="doctor">{booking.practitionerId}</span>
        <span id="modality">{booking.modality}</span>
        <span id="meetingLink">{booking.meetingLink || 'empty'}</span>
        <span id="confirmed">{booking.isConfirmed ? 'yes' : 'no'}</span>
      </div>
    );
  }

  it('renders harness with initial state correctly', () => {
    const html = renderToStaticMarkup(<TestHarness />);
    expect(html).toContain('dr-mahmoud-mostafa');
    expect(html).toContain('In-Clinic');
    expect(html).toContain('empty');
    expect(html).toContain('yes');
  });
});
