import { beforeEach, describe, expect, it, vi } from 'vitest';

const { erpnextGetMock, getCatalogFromCacheMock, getCatalogItemsMock } = vi.hoisted(() => ({
  erpnextGetMock: vi.fn(),
  getCatalogFromCacheMock: vi.fn(),
  getCatalogItemsMock: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      get: erpnextGetMock,
    },
  };
});

vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getCatalogServicesFromCache: getCatalogFromCacheMock,
  getDoctorCustomizationsFromCache: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: getCatalogItemsMock,
}));

vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: vi.fn().mockResolvedValue({
    defaultAppointmentType: 'Nutrition Consultation',
    activePractitioners: [],
  }),
}));

import {
  getBookedIntervals,
  getRangeBookedAppointments,
} from '@/modules/appointments/infrastructure/appointment.repo';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import { getPatientAppointments } from '@/lib/erpnext/services';

describe('US3: Human-readable localized service labels across conflicts, range & directory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCatalogFromCacheMock.mockResolvedValue([
      { id: 'new_visit', item_code: 'new_visit', item_name: 'كشف جديد', duration_minutes: 30 },
      { id: '1st_revisit', item_code: '1st_revisit', item_name: 'اعادة كشف ( اول مرة )', duration_minutes: 15 },
    ]);
    getCatalogItemsMock.mockResolvedValue([]);
  });

  it('displays localized Arabic service label instead of raw billing code new_visit in conflict intervals & range rows', async () => {
    const rawRow = {
      name: 'APT-001',
      patient: 'PAT-1',
      patient_name: 'سلمى',
      appointment_date: '2026-11-12',
      appointment_time: '01:45:00',
      duration: 15,
      custom_duration_minutes: 15,
      custom_catalog_item_id: 'new_visit',
      custom_price_snapshot: null,
      status: 'Open',
      billing_item: 'new_visit',
      appointment_type: 'Nutrition Consultation - 15m',
    };

    erpnextGetMock.mockResolvedValueOnce([rawRow]).mockResolvedValueOnce([rawRow]);

    const intervals = await getBookedIntervals('PRAC-1', '2026-11-12');
    const rangeRows = await getRangeBookedAppointments('PRAC-1', '2026-11-12', '2026-11-12');

    expect(intervals[0]?.serviceName).toBe('كشف جديد');
    expect(intervals[0]?.serviceName).not.toBe('new_visit');
    expect(rangeRows[0]?.serviceName).toBe('كشف جديد');
  });

  it('joins multi-service snapshot labels with " + " across conflict popovers and directory rows', async () => {
    const multiSnapshot = JSON.stringify({
      snapshot_id: 'snap-multi',
      practitioner_id: 'PRAC-1',
      appointment_date: '2026-11-12',
      slot_start_time: '02:00',
      lines: [
        {
          service_id: 'new_visit',
          service_name: 'كشف جديد',
          quantity: 1,
          unit_rate_egp: 200,
          unit_duration_minutes: 15,
          total_duration_minutes: 15,
          is_primary: true,
        },
        {
          service_id: '1st_revisit',
          service_name: 'اعادة كشف ( اول مرة )',
          quantity: 1,
          unit_rate_egp: 100,
          unit_duration_minutes: 10,
          total_duration_minutes: 10,
          is_primary: false,
        },
      ],
      total_duration_minutes: 25,
      total_amount_egp: 300,
      total_amount_usd: 6,
      has_practitioner_overrides: true,
      snapshot_at: '2026-11-12T00:00:00.000Z',
    });

    const row = {
      name: 'APT-MULTI',
      patient: 'PAT-1',
      patient_name: 'منى',
      practitioner: 'PRAC-1',
      practitioner_name: 'د. أحمد سامي',
      appointment_date: '2026-11-12',
      appointment_time: '02:00:00',
      duration: 25,
      custom_duration_minutes: 25,
      custom_catalog_item_id: 'new_visit',
      custom_price_snapshot: multiSnapshot,
      status: 'Open',
      billing_item: 'new_visit',
      appointment_type: 'Nutrition Consultation - 25m',
    };

    erpnextGetMock.mockResolvedValueOnce([row]).mockResolvedValueOnce([row]);

    const intervals = await getBookedIntervals('PRAC-1', '2026-11-12');
    const deskRows = await getTodayAppointments('2026-11-12');

    expect(intervals[0]?.serviceName).toBe('كشف جديد + اعادة كشف ( اول مرة )');
    expect(deskRows[0]?.serviceName).toBe('كشف جديد + اعادة كشف ( اول مرة )');
  });

  it('falls back to getCatalogItems on cold Redis cache for legacy appointments and preserves retired snapshot labels', async () => {
    getCatalogFromCacheMock.mockResolvedValue([]);
    getCatalogItemsMock.mockResolvedValue([
      { id: '1st_revisit', item_code: '1st_revisit', item_name: 'اعادة كشف ( اول مرة )', duration_minutes: 15 },
    ]);

    const retiredSnapshot = JSON.stringify({
      snapshot_id: 'snap-retired',
      practitioner_id: 'PRAC-1',
      appointment_date: '2026-11-12',
      slot_start_time: '03:00',
      lines: [
        {
          service_id: 'retired_vip_plan',
          service_name: 'باقة قديمة محفوظة',
          quantity: 1,
          unit_rate_egp: 500,
          unit_duration_minutes: 45,
          total_duration_minutes: 45,
          is_primary: true,
        },
      ],
      total_duration_minutes: 45,
      total_amount_egp: 500,
      total_amount_usd: 10,
      has_practitioner_overrides: false,
      snapshot_at: '2026-11-12T00:00:00.000Z',
    });

    erpnextGetMock
      .mockResolvedValueOnce([
        {
          name: 'APT-COLD-CACHE',
          appointment_time: '01:00:00',
          duration: 15,
          status: 'Open',
          billing_item: '1st_revisit',
          appointment_type: 'Nutrition Consultation',
        },
        {
          name: 'APT-RETIRED',
          appointment_time: '03:00:00',
          duration: 45,
          custom_duration_minutes: 45,
          custom_catalog_item_id: 'retired_vip_plan',
          custom_price_snapshot: retiredSnapshot,
          status: 'Open',
          billing_item: 'retired_vip_plan',
          appointment_type: 'Nutrition Consultation - 45m',
        },
      ])
      .mockResolvedValueOnce([
        {
          name: 'APT-PORTAL-COLD',
          patient: 'PAT-1',
          appointment_date: '2026-11-12',
          appointment_time: '01:00:00',
          practitioner: 'PRAC-1',
          duration: 15,
          custom_duration_minutes: 15,
          custom_catalog_item_id: '1st_revisit',
          status: 'Open',
          billing_item: '1st_revisit',
        },
      ]);

    const intervals = await getBookedIntervals('PRAC-1', '2026-11-12');
    expect(intervals[0]?.serviceName).toBe('اعادة كشف ( اول مرة )');
    expect(intervals[1]?.serviceName).toBe('باقة قديمة محفوظة');

    const portalDocs = await getPatientAppointments('PAT-1');
    const { mapPortalAppointmentDoc } = await import(
      '@/modules/appointments/domain/appointment-duration-snapshot'
    );
    const portalItem = mapPortalAppointmentDoc(portalDocs[0]!, {
      catalogNameByCode: new Map([['1st_revisit', 'اعادة كشف ( اول مرة )']]),
    });
    expect(portalItem.serviceName).toBe('اعادة كشف ( اول مرة )');
  });
});
