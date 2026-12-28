import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  getDoctorCustomizationsFromCache: vi.fn(),
  getClinicDefaults: vi.fn(),
  loadCatalogNameMap: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    put: vi.fn(),
  },
}));
vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn(),
}));
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));
vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getDoctorCustomizationsFromCache: mocks.getDoctorCustomizationsFromCache,
}));
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
}));
vi.mock('@/modules/catalog/infrastructure/catalog-name-map', () => ({
  loadCatalogNameMap: mocks.loadCatalogNameMap,
}));

import { getAppointmentsList } from '@/modules/admin/appointment-desk';

describe('getAppointmentsList — Authoritative Payment Status Reconciliation (US3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDoctorCustomizationsFromCache.mockResolvedValue({});
    mocks.getClinicDefaults.mockResolvedValue({
      defaultAppointmentDurationMinutes: 15,
    });
    mocks.loadCatalogNameMap.mockResolvedValue({});
  });

  it('reconciles stale Unpaid custom_payment_status with paid_amount > 0 via calculateAppointmentFinancials', async () => {
    mocks.erpGet.mockResolvedValueOnce([
      {
        name: 'APT-PAID-STALE',
        patient: 'PAT-1',
        patient_name: 'Nour',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '10:00:00',
        status: 'Open',
        paid_amount: 50,
        custom_fee_gross: 50,
        custom_discount_amount: 0,
        custom_net_amount: 50,
        custom_payment_status: 'Unpaid',
        custom_payment_mode: 'Cash',
      },
      {
        name: 'APT-PARTIAL-STALE',
        patient: 'PAT-2',
        patient_name: 'Ali',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '10:30:00',
        status: 'Open',
        paid_amount: 25,
        custom_fee_gross: 50,
        custom_discount_amount: 0,
        custom_net_amount: 50,
        custom_payment_status: 'Unpaid',
        custom_payment_mode: 'Cash',
      },
      {
        name: 'APT-INSURANCE-STALE',
        patient: 'PAT-3',
        patient_name: 'Sara',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '11:00:00',
        status: 'Open',
        paid_amount: 50,
        custom_fee_gross: 200,
        custom_discount_amount: 0,
        custom_net_amount: 200,
        custom_payment_status: 'Unpaid',
        custom_payment_mode: 'Insurance',
      },
      {
        name: 'APT-UNPAID-REAL',
        patient: 'PAT-4',
        patient_name: 'Hana',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '11:30:00',
        status: 'Open',
        paid_amount: 0,
        custom_fee_gross: 50,
        custom_discount_amount: 0,
        custom_net_amount: 50,
        custom_payment_status: 'Unpaid',
        custom_payment_mode: 'Cash',
      },
      {
        name: 'APT-NO-NET-PAID',
        patient: 'PAT-5',
        patient_name: 'Omar',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '12:00:00',
        status: 'Open',
        paid_amount: 50,
        custom_payment_status: null,
        custom_payment_mode: 'Cash',
      },
      {
        name: 'APT-PARTIAL-NOW-PAID',
        patient: 'PAT-6',
        patient_name: 'Salma',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '12:30:00',
        status: 'Open',
        paid_amount: 350,
        custom_fee_gross: 500,
        custom_discount_amount: 150,
        custom_net_amount: 350,
        custom_payment_status: 'Partially Paid',
        custom_payment_mode: 'Cash',
      },
      {
        name: 'APT-FREE-ZERO',
        patient: 'PAT-7',
        patient_name: 'Ziad',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '13:00:00',
        status: 'Open',
        paid_amount: 0,
        custom_fee_gross: 100,
        custom_discount_amount: 100,
        custom_net_amount: 0,
        custom_payment_status: 'Unpaid',
        custom_payment_mode: 'Cash',
      },
      {
        name: 'APT-STALE-NET-DISCOUNT',
        patient: 'PAT-8',
        patient_name: 'Mona',
        practitioner: 'DOC-1',
        practitioner_name: 'Dr. M',
        appointment_date: '2026-11-12',
        appointment_time: '13:30:00',
        status: 'Open',
        paid_amount: 350,
        custom_fee_gross: 500,
        custom_discount_amount: 150,
        custom_net_amount: 500, // stale net equal to gross
        custom_payment_status: 'Partially Paid',
        custom_payment_mode: 'Cash',
      },
    ]);

    const items = await getAppointmentsList({ date: '2026-11-12' });
    const byId = new Map(items.map((item) => [item.id, item]));

    expect(byId.get('APT-PAID-STALE')?.paymentStatus).toBe('Paid');
    expect(byId.get('APT-PARTIAL-STALE')?.paymentStatus).toBe('Partially Paid');
    expect(byId.get('APT-INSURANCE-STALE')?.paymentStatus).toBe('Insurance');
    expect(byId.get('APT-UNPAID-REAL')?.paymentStatus).toBe('Unpaid');
    expect(byId.get('APT-NO-NET-PAID')?.paymentStatus).toBe('Partially Paid');
    expect(byId.get('APT-PARTIAL-NOW-PAID')?.paymentStatus).toBe('Paid');
    expect(byId.get('APT-FREE-ZERO')?.paymentStatus).toBe('Free');
    expect(byId.get('APT-STALE-NET-DISCOUNT')?.grossFee).toBe(500);
    expect(byId.get('APT-STALE-NET-DISCOUNT')?.discountAmount).toBe(150);
    expect(byId.get('APT-STALE-NET-DISCOUNT')?.netAmount).toBe(350);
    expect(byId.get('APT-STALE-NET-DISCOUNT')?.paymentStatus).toBe('Paid');
  });
});
