import { beforeEach, describe, expect, it, vi } from 'vitest';

const { erpnextGetMock, erpnextPostMock, redisGetMock, redisSetMock } = vi.hoisted(() => ({
  erpnextGetMock: vi.fn(),
  erpnextPostMock: vi.fn(),
  redisGetMock: vi.fn(),
  redisSetMock: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      get: erpnextGetMock,
      post: erpnextPostMock,
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: redisGetMock,
    set: redisSetMock,
  },
}));

import { ERPNextApiError } from '@/lib/erpnext/client';
import { ConfigurationError, ServiceConfigurationError } from '@/lib/errors';
import {
  buildDurationAppointmentTypeName,
  ensureDurationAppointmentType,
} from '@/modules/appointments/infrastructure/appointment-type.repo';

describe('appointment-type.repo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redisGetMock.mockResolvedValue(null);
    redisSetMock.mockResolvedValue('OK');
  });

  it('builds deterministic scoped Appointment Type names', () => {
    expect(buildDurationAppointmentTypeName('Nutrition Consultation', 15)).toBe(
      'Nutrition Consultation - 15m'
    );
    expect(buildDurationAppointmentTypeName('Nutrition Consultation', 10)).toBe(
      'Nutrition Consultation - 10m'
    );
  });

  it('rejects out-of-bounds durations (<=0 or >480 or non-integer) with ServiceConfigurationError', async () => {
    await expect(ensureDurationAppointmentType('Nutrition Consultation', 0)).rejects.toThrow(
      ServiceConfigurationError
    );
    await expect(ensureDurationAppointmentType('Nutrition Consultation', -15)).rejects.toThrow(
      ServiceConfigurationError
    );
    await expect(ensureDurationAppointmentType('Nutrition Consultation', 481)).rejects.toThrow(
      ServiceConfigurationError
    );
    await expect(ensureDurationAppointmentType('Nutrition Consultation', 12.5)).rejects.toThrow(
      ServiceConfigurationError
    );
  });

  it('returns cached Appointment Type immediately on Redis hit without hitting ERPNext', async () => {
    redisGetMock.mockResolvedValueOnce(
      JSON.stringify({
        appointmentTypeName: 'Nutrition Consultation - 15m',
        defaultDuration: 15,
      })
    );

    const res = await ensureDurationAppointmentType('Nutrition Consultation', 15);

    expect(res).toEqual({
      appointmentTypeName: 'Nutrition Consultation - 15m',
      defaultDuration: 15,
      created: false,
    });
    expect(erpnextGetMock).not.toHaveBeenCalled();
    expect(erpnextPostMock).not.toHaveBeenCalled();
  });

  it('reuses base Appointment Type for 30m when base default_duration matches 30', async () => {
    erpnextGetMock.mockResolvedValueOnce({
      name: 'Nutrition Consultation',
      appointment_type: 'Nutrition Consultation',
      default_duration: 30,
      allow_booking_for: 'Practitioner',
    });

    const res = await ensureDurationAppointmentType('Nutrition Consultation', 30);

    expect(res).toEqual({
      appointmentTypeName: 'Nutrition Consultation',
      defaultDuration: 30,
      created: false,
    });
    expect(erpnextPostMock).not.toHaveBeenCalled();
    expect(redisSetMock).toHaveBeenCalled();
  });

  it('creates scoped Appointment Type (15m / 10m / 25m) on 404 when base duration differs', async () => {
    erpnextGetMock
      .mockResolvedValueOnce({
        name: 'Nutrition Consultation',
        appointment_type: 'Nutrition Consultation',
        default_duration: 30,
        allow_booking_for: 'Practitioner',
      })
      .mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/Appointment Type/Nutrition Consultation - 15m'));
    erpnextPostMock.mockResolvedValueOnce({
      name: 'Nutrition Consultation - 15m',
      appointment_type: 'Nutrition Consultation - 15m',
      default_duration: 15,
      allow_booking_for: 'Practitioner',
    });

    const res = await ensureDurationAppointmentType('Nutrition Consultation', 15);

    expect(res).toEqual({
      appointmentTypeName: 'Nutrition Consultation - 15m',
      defaultDuration: 15,
      created: true,
    });
    expect(erpnextPostMock).toHaveBeenCalledWith(
      '/api/resource/Appointment Type',
      expect.anything(),
      expect.objectContaining({
        appointment_type: 'Nutrition Consultation - 15m',
        default_duration: 15,
        allow_booking_for: 'Practitioner',
      })
    );
  });

  it('recovers safely from concurrent 409 duplicate creation by re-fetching and verifying duration', async () => {
    erpnextGetMock
      .mockResolvedValueOnce({
        name: 'Nutrition Consultation',
        default_duration: 30,
        allow_booking_for: 'Practitioner',
      })
      .mockRejectedValueOnce(new ERPNextApiError(404, 'not found'))
      .mockResolvedValueOnce({
        name: 'Nutrition Consultation - 25m',
        default_duration: 25,
        allow_booking_for: 'Practitioner',
      });
    erpnextPostMock.mockRejectedValueOnce(
      new ERPNextApiError(409, '/api/resource/Appointment Type', { message: 'DuplicateEntryError' })
    );

    const res = await ensureDurationAppointmentType('Nutrition Consultation', 25);

    expect(res).toEqual({
      appointmentTypeName: 'Nutrition Consultation - 25m',
      defaultDuration: 25,
      created: false,
    });
  });

  it('fails loudly with ConfigurationError when existing scoped Appointment Type has drifted default_duration', async () => {
    erpnextGetMock
      .mockResolvedValueOnce({
        name: 'Nutrition Consultation',
        default_duration: 30,
        allow_booking_for: 'Practitioner',
      })
      .mockResolvedValueOnce({
        name: 'Nutrition Consultation - 15m',
        default_duration: 30,
        allow_booking_for: 'Practitioner',
      });

    await expect(ensureDurationAppointmentType('Nutrition Consultation', 15)).rejects.toThrow(
      ConfigurationError
    );
  });
});
