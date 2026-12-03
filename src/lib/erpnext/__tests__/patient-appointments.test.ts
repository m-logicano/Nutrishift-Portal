import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('../client', () => {
  class MockERPNextApiError extends Error {
    constructor(
      public status: number,
      public endpoint: string,
      public responseBody?: unknown
    ) {
      super(`ERPNext API Error [${status}]: ${String(responseBody || '')}`);
      this.name = 'ERPNextApiError';
    }
  }
  return {
    ERPNextApiError: MockERPNextApiError,
    erpnext: {
      get: (...args: unknown[]) => mockGet(...args),
    },
  };
});

import { ConfigurationError } from '@/lib/errors';
import { ERPNextApiError } from '../client';
import { getPatientAppointments } from '../services';

describe('getPatientAppointments (Fail-Loud & Explicit Pagination Limit)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests up to 200 Patient Appointment records via limit_page_length', async () => {
    mockGet.mockResolvedValueOnce([
      {
        name: 'HLC-APP-2026-00044',
        patient: 'PAT-2026-00009',
        appointment_date: '2026-12-01',
        appointment_time: '18:00:00',
        status: 'Scheduled',
      },
    ]);

    const result = await getPatientAppointments('PAT-2026-00009');

    expect(result).toHaveLength(1);
    expect(mockGet).toHaveBeenCalledTimes(1);
    const endpoint = String(mockGet.mock.calls[0]?.[0] ?? '');
    expect(endpoint).toContain('/api/resource/Patient Appointment');
    expect(endpoint).toContain('limit_page_length=200');
  });

  it('falls back to Patient Encounter with limit_page_length=200 when Patient Appointment list is empty', async () => {
    mockGet.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        name: 'HLC-ENC-001',
        patient: 'PAT-2026-00009',
        encounter_date: '2026-11-20',
        status: 'Closed',
      },
    ]);

    const result = await getPatientAppointments('PAT-2026-00009');

    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe('HLC-ENC-001');
    expect(String(mockGet.mock.calls[1]?.[0] ?? '')).toContain('limit_page_length=200');
  });

  it('throws loudly instead of returning [] when ERPNext fails with 500 or network error', async () => {
    mockGet.mockRejectedValueOnce(new ERPNextApiError(500, '/api/resource/Patient Appointment', 'Internal Server Error'));

    await expect(getPatientAppointments('PAT-2026-00009')).rejects.toThrow('ERPNext API Error [500]');
  });

  it('translates HTTP 417 missing custom duration field errors into ConfigurationError', async () => {
    mockGet.mockRejectedValueOnce(
      new ERPNextApiError(
        417,
        '/api/resource/Patient Appointment',
        'Field not permitted in query: custom_duration_minutes'
      )
    );

    await expect(getPatientAppointments('PAT-2026-00009')).rejects.toThrow(ConfigurationError);
  });
});
