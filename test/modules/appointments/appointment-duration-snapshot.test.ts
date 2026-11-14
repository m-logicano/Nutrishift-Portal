import { describe, expect, it, vi } from 'vitest';
import {
  resolveAppointmentServiceLabel,
  resolvePersistedAppointmentDuration,
} from '@/modules/appointments/domain/appointment-duration-snapshot';
import { assertAppointmentSchemaError } from '@/lib/erpnext/appointment-schema-guard';
import { ERPNextApiError } from '@/lib/erpnext/client';
import { ConfigurationError, ServiceConfigurationError } from '@/lib/errors';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

function makeSnapshotJson(
  lines: Array<{
    service_id: string;
    service_name: string;
    unit_duration_minutes: number;
    total_duration_minutes: number;
    is_primary?: boolean;
  }>,
  totalDurationMinutes: number
): string {
  return JSON.stringify({
    snapshot_id: 'snap-1',
    practitioner_id: 'PRAC-1',
    appointment_date: '2026-11-12',
    slot_start_time: '01:45',
    lines: lines.map((line) => ({
      quantity: 1,
      unit_rate_egp: 200,
      is_primary: line.is_primary ?? false,
      ...line,
    })),
    total_duration_minutes: totalDurationMinutes,
    total_amount_egp: 200,
    total_amount_usd: 4,
    has_practitioner_overrides: true,
    snapshot_at: '2026-11-12T00:00:00.000Z',
  });
}

describe('resolvePersistedAppointmentDuration', () => {
  it('prioritizes positive custom_duration_minutes over stale native duration and snapshot', () => {
    const result = resolvePersistedAppointmentDuration({
      duration: 30,
      custom_duration_minutes: 15,
      custom_price_snapshot: makeSnapshotJson(
        [
          {
            service_id: 'new_visit',
            service_name: 'كشف جديد',
            unit_duration_minutes: 25,
            total_duration_minutes: 25,
            is_primary: true,
          },
        ],
        25
      ),
    });

    expect(result.durationMinutes).toBe(15);
    expect(result.source).toBe('custom_duration_field');
    expect(result.hasLegacyDurationFallback).toBe(false);
    expect(result.parsedSnapshot?.lines[0]?.service_name).toBe('كشف جديد');
  });

  it('uses custom_price_snapshot.total_duration_minutes when custom_duration_minutes is missing or zero', () => {
    const result = resolvePersistedAppointmentDuration({
      duration: 30,
      custom_duration_minutes: null,
      custom_price_snapshot: makeSnapshotJson(
        [
          {
            service_id: 'new_visit',
            service_name: 'كشف جديد',
            unit_duration_minutes: 15,
            total_duration_minutes: 15,
            is_primary: true,
          },
          {
            service_id: 'inbody',
            service_name: 'قياس InBody',
            unit_duration_minutes: 10,
            total_duration_minutes: 10,
          },
        ],
        25
      ),
    });

    expect(result.durationMinutes).toBe(25);
    expect(result.source).toBe('price_snapshot');
    expect(result.hasLegacyDurationFallback).toBe(false);
  });

  it('sums positive snapshot line durations if total_duration_minutes is 0 in snapshot', () => {
    const result = resolvePersistedAppointmentDuration({
      duration: 30,
      custom_duration_minutes: 0,
      custom_price_snapshot: makeSnapshotJson(
        [
          {
            service_id: 'new_visit',
            service_name: 'كشف جديد',
            unit_duration_minutes: 20,
            total_duration_minutes: 20,
            is_primary: true,
          },
          {
            service_id: '1st_revisit',
            service_name: 'متابعة أولى',
            unit_duration_minutes: 25,
            total_duration_minutes: 25,
          },
        ],
        0
      ),
    });

    expect(result.durationMinutes).toBe(45);
    expect(result.source).toBe('price_snapshot');
  });

  it('gracefully survives malformed snapshot JSON and falls through to native duration', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const result = resolvePersistedAppointmentDuration({
        duration: 15,
        custom_duration_minutes: null,
        custom_price_snapshot: '{broken-json',
      });

      expect(result.durationMinutes).toBe(15);
      expect(result.source).toBe('native_duration');
      expect(result.parsedSnapshot).toBeNull();
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('fails loudly with ServiceConfigurationError when all three duration sources are absent/non-positive by default', () => {
    expect(() =>
      resolvePersistedAppointmentDuration(
        {
          duration: 0,
          custom_duration_minutes: null,
          custom_price_snapshot: null,
        },
        { appointmentId: 'APT-0001' }
      )
    ).toThrow(ServiceConfigurationError);
  });

  it('falls back with structured warning only when allowLegacyNullFallback is explicitly true', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const result = resolvePersistedAppointmentDuration(
        {
          duration: null,
          custom_duration_minutes: null,
          custom_price_snapshot: null,
        },
        { appointmentId: 'APT-LEGACY-1', allowLegacyNullFallback: true }
      );

      expect(result.durationMinutes).toBe(30);
      expect(result.source).toBe('configured_default_fallback');
      expect(result.hasLegacyDurationFallback).toBe(true);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('APT-LEGACY-1'));
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('resolveAppointmentServiceLabel', () => {
  it('joins unique localized multi-service snapshot titles with " + "', () => {
    const snapshotJson = makeSnapshotJson(
      [
        {
          service_id: 'new_visit',
          service_name: 'كشف جديد',
          unit_duration_minutes: 15,
          total_duration_minutes: 15,
          is_primary: true,
        },
        {
          service_id: 'inbody',
          service_name: 'قياس InBody',
          unit_duration_minutes: 10,
          total_duration_minutes: 10,
        },
      ],
      25
    );

    const label = resolveAppointmentServiceLabel({
      custom_price_snapshot: snapshotJson,
      billing_item: 'new_visit',
    });

    expect(label).toBe('كشف جديد + قياس InBody');
  });

  it('translates raw code service_name inside snapshot via catalog map and preserves retired service snapshot labels', () => {
    const snapshotJson = makeSnapshotJson(
      [
        {
          service_id: 'new_visit',
          service_name: 'new_visit',
          unit_duration_minutes: 15,
          total_duration_minutes: 15,
          is_primary: true,
        },
        {
          service_id: 'retired_item',
          service_name: 'باقة قديمة محفوظة',
          unit_duration_minutes: 15,
          total_duration_minutes: 15,
        },
      ],
      30
    );
    const catalog = new Map([['new_visit', 'كشف جديد']]);

    const label = resolveAppointmentServiceLabel(
      { custom_price_snapshot: snapshotJson },
      { catalogNameByCode: catalog }
    );

    expect(label).toBe('كشف جديد + باقة قديمة محفوظة');
  });

  it('resolves legacy catalog-backed labels without snapshot and falls back to centralized copy', () => {
    const catalog = new Map([['1st_revisit', 'اعادة كشف ( اول مرة )']]);

    expect(
      resolveAppointmentServiceLabel(
        { billing_item: '1st_revisit', appointment_type: 'Nutrition Consultation' },
        { catalogNameByCode: catalog }
      )
    ).toBe('اعادة كشف ( اول مرة )');

    expect(resolveAppointmentServiceLabel({})).toBe(
      APPOINTMENTS_COPY.ar.fallbacks.defaultServiceLabel
    );
  });
});

describe('assertAppointmentSchemaError', () => {
  it('translates ERPNext 417 missing custom field errors into actionable ConfigurationError', () => {
    const apiErr = new ERPNextApiError(417, '/api/resource/Patient Appointment', {
      exception: 'frappe.exceptions.DataError: Field not permitted in query: custom_duration_minutes',
    });

    expect(() => assertAppointmentSchemaError(apiErr)).toThrow(ConfigurationError);
    try {
      assertAppointmentSchemaError(apiErr);
    } catch (caught) {
      expect((caught as ConfigurationError).message).toContain(
        'scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute'
      );
    }
  });

  it('does not intercept unrelated ERPNext errors', () => {
    const otherErr = new ERPNextApiError(417, '/api/resource/Patient Appointment', {
      message: 'Practitioner is double-booked',
    });

    expect(() => assertAppointmentSchemaError(otherErr)).not.toThrow();
  });
});
