import { beforeEach, describe, expect, it, vi } from 'vitest';

const { erpnextGetMock, getCatalogFromCacheMock, getCatalogItemsMock } = vi.hoisted(() => ({
  erpnextGetMock: vi.fn(),
  getCatalogFromCacheMock: vi.fn(),
  getCatalogItemsMock: vi.fn(),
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
}));

vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: getCatalogItemsMock,
}));

import { ERPNextApiError } from '@/lib/erpnext/client';
import { ConfigurationError } from '@/lib/errors';
import {
  getBookedIntervals,
  getRangeBookedAppointments,
} from '@/modules/appointments/infrastructure/appointment.repo';

describe('appointment.repo duration resolution & 417 fail-loud guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCatalogFromCacheMock.mockResolvedValue([
      { id: 'new_visit', item_code: 'new_visit', item_name: 'كشف جديد' },
    ]);
    getCatalogItemsMock.mockResolvedValue([
      { id: 'new_visit', item_code: 'new_visit', item_name: 'كشف جديد' },
    ]);
  });

  it('queries custom duration/snapshot fields and uses custom_duration_minutes over stale native duration', async () => {
    erpnextGetMock.mockResolvedValueOnce([
      {
        name: 'APT-15M',
        patient: 'PAT-1',
        patient_name: 'سمر',
        appointment_time: '01:45:00',
        duration: 30,
        custom_duration_minutes: 15,
        custom_catalog_item_id: 'new_visit',
        custom_price_snapshot: null,
        status: 'Open',
        billing_item: 'new_visit',
        appointment_type: 'Nutrition Consultation - 15m',
      },
    ]);

    const intervals = await getBookedIntervals('PRAC-1', '2026-11-12');

    expect(erpnextGetMock).toHaveBeenCalledWith(
      expect.stringContaining('"custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot"'),
      expect.anything(),
      expect.anything()
    );
    expect(intervals).toHaveLength(1);
    expect(intervals[0]).toMatchObject({
      id: 'APT-15M',
      startMinutes: 105,
      endMinutes: 120,
      serviceName: 'كشف جديد',
    });
  });

  it('uses snapshot total_duration_minutes when custom_duration_minutes is absent in range queries', async () => {
    const snapshot = JSON.stringify({
      snapshot_id: 'snap-25',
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
          service_id: 'inbody',
          service_name: 'قياس InBody',
          quantity: 1,
          unit_rate_egp: 50,
          unit_duration_minutes: 10,
          total_duration_minutes: 10,
          is_primary: false,
        },
      ],
      total_duration_minutes: 25,
      total_amount_egp: 250,
      total_amount_usd: 5,
      has_practitioner_overrides: true,
      snapshot_at: '2026-11-12T00:00:00.000Z',
    });

    erpnextGetMock.mockResolvedValueOnce([
      {
        name: 'APT-25M',
        patient: 'PAT-2',
        patient_name: 'منى',
        appointment_date: '2026-11-12',
        appointment_time: '02:00:00',
        duration: 30,
        custom_duration_minutes: null,
        custom_catalog_item_id: 'new_visit',
        custom_price_snapshot: snapshot,
        status: 'Open',
        billing_item: 'new_visit',
        appointment_type: 'Nutrition Consultation',
      },
    ]);

    const rows = await getRangeBookedAppointments('PRAC-1', '2026-11-12', '2026-11-12');

    expect(erpnextGetMock).toHaveBeenCalledWith(
      expect.stringContaining('"custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot"'),
      expect.anything(),
      expect.anything()
    );
    expect(rows[0]).toMatchObject({
      id: 'APT-25M',
      durationMinutes: 25,
      serviceName: 'كشف جديد + قياس InBody',
    });
  });

  it('tolerates legacy pre-058 null duration rows via explicit legacy fallback', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      erpnextGetMock.mockResolvedValueOnce([
        {
          name: 'APT-LEGACY',
          appointment_time: '03:00:00',
          duration: null,
          custom_duration_minutes: null,
          custom_price_snapshot: null,
          status: 'Open',
        },
      ]);

      const intervals = await getBookedIntervals('PRAC-1', '2026-11-12');

      expect(intervals[0]?.startMinutes).toBe(180);
      expect(intervals[0]?.endMinutes).toBe(210);
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('translates ERPNext 417 missing custom field errors into actionable ConfigurationError', async () => {
    erpnextGetMock.mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient Appointment', {
        exception: 'frappe.exceptions.DataError: Field not permitted in query: custom_duration_minutes',
      })
    );

    await expect(getBookedIntervals('PRAC-1', '2026-11-12')).rejects.toThrow(ConfigurationError);
  });
});
