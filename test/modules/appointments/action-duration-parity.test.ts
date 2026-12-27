import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  erpnextGetMock,
  erpnextPostMock,
  erpnextPutMock,
  erpnextDeleteMock,
  redisGetMock,
  redisSetMock,
  acquireSlotHoldMock,
  releaseSlotHoldMock,
  nextBookingSeqMock,
  getBookedIntervalsMock,
  bookAppointmentMock,
  getCatalogServicesFromCacheMock,
  getCatalogItemsMock,
  getDoctorCustomizationsFromCacheMock,
  getClinicDefaultsMock,
  getPatientProfileMock,
  getPatientInvoicesMock,
} = vi.hoisted(() => ({
  erpnextGetMock: vi.fn(),
  erpnextPostMock: vi.fn(),
  erpnextPutMock: vi.fn(),
  erpnextDeleteMock: vi.fn(),
  redisGetMock: vi.fn(),
  redisSetMock: vi.fn(),
  acquireSlotHoldMock: vi.fn(),
  releaseSlotHoldMock: vi.fn(),
  nextBookingSeqMock: vi.fn(),
  getBookedIntervalsMock: vi.fn(),
  bookAppointmentMock: vi.fn(),
  getCatalogServicesFromCacheMock: vi.fn(),
  getCatalogItemsMock: vi.fn(),
  getDoctorCustomizationsFromCacheMock: vi.fn(),
  getClinicDefaultsMock: vi.fn(),
  getPatientProfileMock: vi.fn(),
  getPatientInvoicesMock: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/auth', () => ({
  auth: vi.fn().mockResolvedValue({
    user: { email: 'staff@nutri-shift.com', role: 'admin', kind: 'staff', patientId: 'PAT-1' },
  }),
  requireAuth: vi.fn().mockResolvedValue({
    email: 'patient@nutri-shift.com',
    role: 'patient',
    patientId: 'PAT-1',
    name: 'سلمى',
  }),
  requireStaff: vi.fn().mockResolvedValue({
    email: 'staff@nutri-shift.com',
    role: 'admin',
    staffRole: 'admin',
    name: 'Admin',
  }),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({
    email: 'staff@nutri-shift.com',
    role: 'admin',
    staffRole: 'admin',
    name: 'Admin',
  }),
  requireAuth: vi.fn().mockResolvedValue({
    email: 'patient@nutri-shift.com',
    role: 'patient',
    patientId: 'PAT-1',
    name: 'سلمى',
  }),
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: vi.fn().mockResolvedValue({
    userId: 'staff-1',
    roleId: 'admin',
    permissions: ['clinical:appointments:reschedule', 'clinical:appointments:cancel', 'clinical:appointments:delete'],
  }),
}));

vi.mock('@/modules/auth/application/impersonation.service', () => ({
  assertNotImpersonating: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      get: erpnextGetMock,
      post: erpnextPostMock,
      put: erpnextPutMock,
      delete: erpnextDeleteMock,
    },
  };
});

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: redisGetMock,
    set: redisSetMock,
    del: vi.fn(),
    incr: vi.fn(),
    expire: vi.fn(),
  },
}));

vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  getPractitioner: vi.fn().mockResolvedValue({
    name: 'PRAC-1',
    practitioner_name: 'د. أحمد سامي',
    department: 'Clinical Nutrition',
  }),
  resolveServiceUnit: vi.fn().mockReturnValue('Clinic Room 1 - NS'),
}));

vi.mock('@/modules/appointments/infrastructure/schedule.repo', () => ({
  getPractitionerDaySchedule: vi.fn().mockResolvedValue([{ fromTime: '01:00', toTime: '05:00' }]),
}));

vi.mock('@/modules/appointments/infrastructure/appointment.repo', () => ({
  getBookedIntervals: getBookedIntervalsMock,
  getRangeBookedAppointments: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/modules/appointments/infrastructure/queue.cache', () => ({
  acquireSlotHold: acquireSlotHoldMock,
  releaseSlotHold: releaseSlotHoldMock,
  nextBookingSequence: nextBookingSeqMock,
}));

vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getCatalogServicesFromCache: getCatalogServicesFromCacheMock,
  getDoctorCustomizationsFromCache: getDoctorCustomizationsFromCacheMock,
}));

vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: getCatalogItemsMock,
}));

vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: getClinicDefaultsMock,
}));

vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'tenant-default',
  };
});

vi.mock('@/lib/queue/client', () => ({
  getAppointmentQueue: () => ({ add: vi.fn().mockResolvedValue(undefined) }),
  getNotificationQueue: () => ({ add: vi.fn().mockResolvedValue(undefined) }),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/erpnext/services', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/services')>('@/lib/erpnext/services');
  return {
    ...actual,
    getPatientProfile: getPatientProfileMock,
    getPatientInvoices: getPatientInvoicesMock,
    syncMemberWithERPNext: vi.fn(),
  };
});

vi.mock('@/modules/patients/application/resolve-patient-identity', () => ({
  resolvePatientIdentity: vi.fn().mockResolvedValue({
    resolvedPatient: { patientId: 'PAT-1', patientName: 'سلمى' },
  }),
}));

vi.mock('@/modules/appointments/application/book-appointment.action', async () => {
  const actual = await vi.importActual<typeof import('@/modules/appointments/application/book-appointment.action')>(
    '@/modules/appointments/application/book-appointment.action'
  );
  return {
    ...actual,
    bookAppointment: bookAppointmentMock,
  };
});

import { ERPNextApiError } from '@/lib/erpnext/client';
import { AppointmentDurationPersistenceError, ConfigurationError } from '@/lib/errors';
import { rescheduleAppointment } from '@/modules/appointments/application/reschedule-appointment.action';
import { getTodayAppointments } from '@/modules/admin/appointment-desk';
import {
  getPatientQuickCardDataAction,
  receptionBookAppointmentAction,
  receptionRescheduleAppointmentAction,
} from '@/actions/admin';
import { publicBookAppointmentAction } from '@/actions/public-booking';
import { rescheduleAppointmentAction } from '@/actions/appointments';
import { getPatientAppointments } from '@/lib/erpnext/services';

describe('US2: Duration parity across reschedule, desk, quick card, public booking & patient portal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redisGetMock.mockResolvedValue(null);
    redisSetMock.mockResolvedValue('OK');
    acquireSlotHoldMock.mockResolvedValue(true);
    releaseSlotHoldMock.mockResolvedValue(undefined);
    nextBookingSeqMock.mockResolvedValue(2);
    getBookedIntervalsMock.mockResolvedValue([]);
    erpnextDeleteMock.mockResolvedValue({ message: 'deleted' });
    erpnextPutMock.mockResolvedValue({ name: 'APT-OLD', status: 'Rescheduled' });

    getCatalogServicesFromCacheMock.mockResolvedValue([
      { id: 'new_visit', item_code: 'new_visit', item_name: 'كشف جديد', duration_minutes: 30 },
      { id: '1st_revisit', item_code: '1st_revisit', item_name: 'متابعة أولى', duration_minutes: 15 },
    ]);
    getCatalogItemsMock.mockResolvedValue([
      { id: 'new_visit', item_code: 'new_visit', item_name: 'كشف جديد', duration_minutes: 30, is_active: true, service_type: 'consultation' },
    ]);
    getDoctorCustomizationsFromCacheMock.mockResolvedValue({
      'PRAC-1': {
        practitioner_id: 'PRAC-1',
        allowed_service_ids: [],
        allowed_package_ids: [],
        buffer_minutes: 0,
        service_overrides: {
          new_visit: { custom_duration_minutes: 45, custom_rate_egp: 500, is_available: true },
        },
        package_overrides: {},
      },
    });
    getClinicDefaultsMock.mockResolvedValue({
      defaultAppointmentType: 'Nutrition Consultation',
      defaultAppointmentDurationMinutes: 30,
      consultationFees: { initialEGP: 300 },
      activePractitioners: ['PRAC-1'],
    });
    getPatientProfileMock.mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'سلمى أحمد',
      email: 'salma@example.com',
      dob: '1995-01-01',
    });
    getPatientInvoicesMock.mockResolvedValue([]);
  });

  it('rescheduleAppointment preserves 15m custom duration even when old native duration drifted to 30m and rolls back on mismatch', async () => {
    const snap15 = JSON.stringify({
      snapshot_id: 'snap-15',
      practitioner_id: 'PRAC-1',
      appointment_date: '2026-11-12',
      slot_start_time: '01:45',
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
      ],
      total_duration_minutes: 15,
      total_amount_egp: 200,
      total_amount_usd: 4,
      has_practitioner_overrides: true,
      snapshot_at: '2026-11-12T00:00:00.000Z',
    });

    erpnextGetMock.mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('/api/resource/Patient Appointment/APT-OLD')) {
        return {
          name: 'APT-OLD',
          patient: 'PAT-1',
          patient_name: 'سلمى',
          practitioner: 'PRAC-1',
          practitioner_name: 'د. أحمد سامي',
          appointment_date: '2026-11-12',
          appointment_time: '01:45:00',
          duration: 30,
          custom_duration_minutes: 15,
          custom_catalog_item_id: 'new_visit',
          custom_price_snapshot: snap15,
          billing_item: 'new_visit',
          appointment_type: 'Nutrition Consultation',
          status: 'Open',
        };
      }
      if (endpoint.endsWith('Nutrition%20Consultation')) {
        return { name: 'Nutrition Consultation', default_duration: 30, allow_booking_for: 'Practitioner' };
      }
      if (endpoint.includes('Nutrition%20Consultation%20-%2015m')) {
        return { name: 'Nutrition Consultation - 15m', default_duration: 15, allow_booking_for: 'Practitioner' };
      }
      throw new ERPNextApiError(404, endpoint);
    });

    erpnextPostMock.mockResolvedValueOnce({
      name: 'APT-NEW-15',
      appointment_type: 'Nutrition Consultation - 15m',
      duration: 15,
      custom_duration_minutes: 15,
      custom_price_snapshot: snap15,
      status: 'Open',
    });

    const okRes = await rescheduleAppointment(
      { appointmentId: 'APT-OLD', newDate: '2026-11-13', newSlotStartTime: '02:00' },
      'salma@example.com'
    );

    expect(acquireSlotHoldMock).toHaveBeenCalledWith('PRAC-1', '2026-11-13', '02:00', expect.any(Number), 'salma@example.com', 15);
    expect(erpnextPostMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment',
      expect.anything(),
      expect.objectContaining({
        appointment_type: 'Nutrition Consultation - 15m',
        duration: 15,
        custom_duration_minutes: 15,
        custom_catalog_item_id: 'new_visit',
        custom_price_snapshot: snap15,
      })
    );
    expect(okRes).toMatchObject({
      success: true,
      newAppointmentId: 'APT-NEW-15',
      durationMinutes: 15,
      serviceName: 'كشف جديد',
    });

    vi.clearAllMocks();
    redisGetMock.mockResolvedValue(null);
    acquireSlotHoldMock.mockResolvedValue(true);
    getBookedIntervalsMock.mockResolvedValue([]);
    erpnextDeleteMock.mockResolvedValue({ ok: true });
    erpnextGetMock.mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('/api/resource/Patient Appointment/APT-OLD')) {
        return {
          name: 'APT-OLD',
          patient: 'PAT-1',
          practitioner: 'PRAC-1',
          appointment_date: '2026-11-12',
          appointment_time: '01:45:00',
          duration: 30,
          custom_duration_minutes: 15,
          custom_catalog_item_id: 'new_visit',
          custom_price_snapshot: snap15,
          billing_item: 'new_visit',
          appointment_type: 'Nutrition Consultation - 15m',
          status: 'Open',
        };
      }
      if (endpoint.endsWith('Nutrition%20Consultation')) {
        return { name: 'Nutrition Consultation', default_duration: 30, allow_booking_for: 'Practitioner' };
      }
      return { name: 'Nutrition Consultation - 15m', default_duration: 15, allow_booking_for: 'Practitioner' };
    });
    erpnextPostMock.mockResolvedValueOnce({
      name: 'APT-CORRUPT',
      appointment_type: 'Nutrition Consultation',
      duration: 30,
      custom_duration_minutes: null,
      custom_price_snapshot: snap15,
    });

    await expect(
      rescheduleAppointment(
        { appointmentId: 'APT-OLD', newDate: '2026-11-13', newSlotStartTime: '02:00' },
        'salma@example.com'
      )
    ).rejects.toThrow(AppointmentDurationPersistenceError);

    expect(erpnextDeleteMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-CORRUPT',
      expect.anything()
    );
    expect(erpnextPutMock).not.toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-OLD',
      expect.anything(),
      expect.objectContaining({ status: 'Rescheduled' })
    );
    expect(nextBookingSeqMock).not.toHaveBeenCalled();
  });

  it('getTodayAppointments honors persisted custom_duration_minutes without mutable doctor override masking and fails loud on 417', async () => {
    erpnextGetMock.mockResolvedValueOnce([
      {
        name: 'APT-HIST-15',
        patient: 'PAT-1',
        patient_name: 'سلمى',
        practitioner: 'PRAC-1',
        practitioner_name: 'د. أحمد سامي',
        appointment_date: '2026-11-12',
        appointment_time: '01:45:00',
        status: 'Open',
        billing_item: 'new_visit',
        appointment_type: 'Nutrition Consultation - 15m',
        duration: 30,
        custom_duration_minutes: 15,
        custom_catalog_item_id: 'new_visit',
        custom_price_snapshot: null,
      },
    ]);

    const items = await getTodayAppointments('2026-11-12');
    expect(erpnextGetMock).toHaveBeenCalledWith(
      expect.stringContaining('"custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot"'),
      expect.anything(),
      expect.anything()
    );
    expect(items[0]?.duration).toBe(15);
    expect(items[0]?.serviceName).toBe('كشف جديد');

    erpnextGetMock.mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient Appointment', {
        exception: 'Field not permitted in query: custom_duration_minutes',
      })
    );
    await expect(getTodayAppointments('2026-11-12')).rejects.toThrow(ConfigurationError);
  });

  it('getPatientQuickCardDataAction reads persisted custom_duration_minutes instead of mutable catalog override and returns localized serviceName', async () => {
    erpnextGetMock.mockResolvedValueOnce({
      name: 'APT-QC-15',
      patient: 'PAT-1',
      patient_name: 'سلمى',
      practitioner: 'PRAC-1',
      practitioner_name: 'د. أحمد سامي',
      appointment_date: '2026-11-12',
      appointment_time: '01:45:00',
      status: 'Open',
      billing_item: 'new_visit',
      duration: 30,
      custom_duration_minutes: 15,
      custom_catalog_item_id: 'new_visit',
      custom_price_snapshot: null,
    });

    const card = await getPatientQuickCardDataAction({
      patientId: 'PAT-1',
      appointmentId: 'APT-QC-15',
    });

    expect(card.success).toBe(true);
    expect(card.data?.currentAppointment?.durationMinutes).toBe(15);
    expect(card.data?.currentAppointment?.serviceName).toBe('كشف جديد');
  });

  it('publicBookAppointmentAction & receptionBookAppointmentAction & reschedule actions return resolved durationMinutes & serviceName', async () => {
    bookAppointmentMock.mockResolvedValue({
      appointmentId: 'APT-PUB-1',
      bookingSequenceNumber: 5,
      scheduledStartTime: '01:45',
      durationMinutes: 15,
      serviceName: 'كشف جديد',
      practitionerName: 'د. أحمد سامي',
      appointmentDate: '2026-11-12',
      itemId: 'new_visit',
    });

    const pubRes = await publicBookAppointmentAction({
      patientName: 'سارة علي',
      phone: '01012345678',
      sex: 'Female',
      primaryGoal: 'weight_loss',
      practitionerId: 'PRAC-1',
      catalogItemId: 'new_visit',
      appointmentDate: '2026-11-12',
      slotStartTime: '01:45',
    });
    expect(pubRes.success).toBe(true);
    if (pubRes.success) {
      expect(pubRes.durationMinutes).toBe(15);
      expect(pubRes.serviceName).toBe('كشف جديد');
    }

    const recRes = await receptionBookAppointmentAction({
      practitionerId: 'PRAC-1',
      patientId: 'PAT-1',
      patientName: 'سلمى',
      patientEmail: 'salma@example.com',
      catalogItemId: 'new_visit',
      appointmentDate: '2026-11-12',
      slotStartTime: '01:45',
      isConfirmed: true,
      custom_modality: 'In-Clinic',
    });
    expect(recRes).toMatchObject({
      success: true,
      durationMinutes: 15,
      serviceName: 'كشف جديد',
    });

    erpnextGetMock.mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('/api/resource/Patient Appointment/APT-OLD')) {
        return {
          name: 'APT-OLD',
          patient: 'PAT-1',
          practitioner: 'PRAC-1',
          appointment_date: '2026-11-12',
          appointment_time: '01:45:00',
          duration: 15,
          custom_duration_minutes: 15,
          custom_catalog_item_id: 'new_visit',
          billing_item: 'new_visit',
          appointment_type: 'Nutrition Consultation - 15m',
          status: 'Open',
        };
      }
      if (endpoint.endsWith('Nutrition%20Consultation')) {
        return { name: 'Nutrition Consultation', default_duration: 30, allow_booking_for: 'Practitioner' };
      }
      return { name: 'Nutrition Consultation - 15m', default_duration: 15, allow_booking_for: 'Practitioner' };
    });
    erpnextPostMock.mockResolvedValue({
      name: 'APT-RESCHED-15',
      appointment_type: 'Nutrition Consultation - 15m',
      duration: 15,
      custom_duration_minutes: 15,
    });

    const portalResched = await rescheduleAppointmentAction({
      appointmentId: 'APT-OLD',
      newDate: '2026-11-13',
      newSlotStartTime: '03:00',
    });
    expect(portalResched).toMatchObject({
      success: true,
      durationMinutes: 15,
      serviceName: 'كشف جديد',
    });

    const staffResched = await receptionRescheduleAppointmentAction({
      appointmentId: 'APT-OLD',
      newDate: '2026-11-13',
      newSlotStartTime: '03:15',
    });
    expect(staffResched).toMatchObject({
      success: true,
      durationMinutes: 15,
      serviceName: 'كشف جديد',
    });
  });

  it('getPatientAppointments fetches practitioner & custom duration fields, fails loud on 417, and portal mapping preserves 15m + localized serviceName', async () => {
    erpnextGetMock.mockResolvedValueOnce([
      {
        name: 'APT-PORTAL-15',
        patient: 'PAT-1',
        patient_name: 'سلمى',
        practitioner: 'PRAC-1',
        practitioner_name: 'د. أحمد سامي',
        appointment_date: '2026-11-15',
        appointment_time: '01:45:00',
        duration: 30,
        custom_duration_minutes: 15,
        custom_catalog_item_id: 'new_visit',
        billing_item: 'new_visit',
        appointment_type: 'Nutrition Consultation - 15m',
        status: 'Open',
      },
    ]);

    const docs = await getPatientAppointments('PAT-1');
    expect(erpnextGetMock).toHaveBeenCalledWith(
      expect.stringContaining('"custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot"'),
      expect.anything(),
      expect.anything()
    );

    const { mapPortalAppointmentDoc } = await import(
      '@/modules/appointments/domain/appointment-duration-snapshot'
    );
    const mapped = mapPortalAppointmentDoc(docs[0]!, {
      catalogNameByCode: new Map([['new_visit', 'كشف جديد']]),
    });

    expect(mapped).toMatchObject({
      id: 'APT-PORTAL-15',
      practitionerId: 'PRAC-1',
      itemId: 'new_visit',
      serviceName: 'كشف جديد',
      durationMinutes: 15,
    });

    erpnextGetMock.mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient Appointment', {
        exception: 'Field not permitted in query: custom_duration_minutes',
      })
    );
    await expect(getPatientAppointments('PAT-1')).rejects.toThrow(ConfigurationError);
  });
});
