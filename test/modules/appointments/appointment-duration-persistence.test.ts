import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  erpnextGetMock,
  erpnextPostMock,
  erpnextPutMock,
  erpnextDeleteMock,
  redisGetMock,
  redisSetMock,
  redisDelMock,
  redisIncrMock,
  redisExpireMock,
  acquireSlotHoldMock,
  releaseSlotHoldMock,
  nextBookingSeqMock,
  notifQueueAddMock,
  apptQueueAddMock,
  logAuditMock,
  revalidateTagMock,
  doctorBufferState,
} = vi.hoisted(() => ({
  erpnextGetMock: vi.fn(),
  erpnextPostMock: vi.fn(),
  erpnextPutMock: vi.fn(),
  erpnextDeleteMock: vi.fn(),
  redisGetMock: vi.fn(),
  redisSetMock: vi.fn(),
  redisDelMock: vi.fn(),
  redisIncrMock: vi.fn(),
  redisExpireMock: vi.fn(),
  acquireSlotHoldMock: vi.fn(),
  releaseSlotHoldMock: vi.fn(),
  nextBookingSeqMock: vi.fn(),
  notifQueueAddMock: vi.fn(),
  apptQueueAddMock: vi.fn(),
  logAuditMock: vi.fn(),
  revalidateTagMock: vi.fn(),
  doctorBufferState: { buffer_minutes: 0 },
}));

vi.mock('next/cache', () => ({
  revalidateTag: revalidateTagMock,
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
    del: redisDelMock,
    incr: redisIncrMock,
    expire: redisExpireMock,
    scan: vi.fn().mockResolvedValue(['0', []]),
  },
}));

vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  getPractitioner: vi.fn().mockResolvedValue({
    name: 'PRAC-1',
    practitioner_name: 'د. أحمد سامي',
    department: 'Clinical Nutrition',
    default_currency: 'EGP',
  }),
  resolveServiceUnit: vi.fn().mockReturnValue('Clinic Room 1 - NS'),
}));

vi.mock('@/modules/appointments/infrastructure/schedule.repo', () => ({
  getPractitionerDaySchedule: vi.fn().mockResolvedValue([{ fromTime: '01:00', toTime: '04:00' }]),
}));

vi.mock('@/modules/appointments/infrastructure/queue.cache', async () => {
  const actual = await vi.importActual<typeof import('@/modules/appointments/infrastructure/queue.cache')>(
    '@/modules/appointments/infrastructure/queue.cache'
  );
  return {
    ...actual,
    acquireSlotHold: acquireSlotHoldMock,
    releaseSlotHold: releaseSlotHoldMock,
    nextBookingSequence: nextBookingSeqMock,
    getActiveHolds: vi.fn().mockResolvedValue(new Map()),
    getActiveHoldIntervals: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('@/modules/roster/infrastructure/roster-cache.repo', () => ({
  rosterCacheRepo: {
    getDoctorBreaks: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getServiceDiscountRulesFromCache: vi.fn().mockResolvedValue([]),
  getCatalogServicesFromCache: vi.fn().mockResolvedValue([
    {
      id: 'new_visit',
      item_code: 'new_visit',
      item_name: 'كشف جديد',
      item_group: 'Services',
      service_type: 'consultation',
      standard_rate_egp: 300,
      standard_rate_usd: 10,
      duration_minutes: 30,
      is_active: true,
      requires_practitioner: true,
      is_billable: true,
    },
    {
      id: '1st_revisit',
      item_code: '1st_revisit',
      item_name: 'متابعة أولى',
      item_group: 'Services',
      service_type: 'follow_up',
      standard_rate_egp: 150,
      standard_rate_usd: 5,
      duration_minutes: 15,
      is_active: true,
      requires_practitioner: true,
      is_billable: true,
    },
    {
      id: 'diet_sheet',
      item_code: 'diet_sheet',
      item_name: 'نظام غذائي',
      item_group: 'Services',
      service_type: 'auxiliary',
      standard_rate_egp: 50,
      standard_rate_usd: 2,
      duration_minutes: 0,
      is_active: true,
      requires_practitioner: false,
      is_billable: true,
    },
  ]),
  getDoctorCustomizationsFromCache: vi.fn().mockImplementation(async () => ({
    'PRAC-1': {
      practitioner_id: 'PRAC-1',
      allowed_service_ids: [],
      allowed_package_ids: [],
      buffer_minutes: doctorBufferState.buffer_minutes,
      service_overrides: {
        new_visit: { custom_duration_minutes: 15, custom_rate_egp: 200, is_available: true },
        '1st_revisit': { custom_duration_minutes: 10, custom_rate_egp: 100, is_available: true },
      },
      package_overrides: {},
    },
  })),
}));

vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: vi.fn().mockResolvedValue([
    {
      id: 'new_visit',
      item_code: 'new_visit',
      item_name: 'كشف جديد',
      item_group: 'Services',
      service_type: 'consultation',
      standard_rate_egp: 300,
      standard_rate_usd: 10,
      duration_minutes: 30,
      is_active: true,
      requires_practitioner: true,
      is_billable: true,
    },
  ]),
  getPractitionerOverrides: vi.fn().mockResolvedValue([]),
  getLocalPractitionerOverride: vi.fn().mockReturnValue(undefined),
}));

vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: vi.fn().mockResolvedValue({
    defaultAppointmentType: 'Nutrition Consultation',
    activePractitioners: ['PRAC-1'],
    bookingPolicies: {
      leadTimeMinutesByChannel: {
        staff: 0,
        patient_portal: 30,
        public: 30,
      },
    },
  }),
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: vi.fn().mockResolvedValue({
    name: 'PAT-001',
    patient_name: 'سلمى أحمد',
    email: 'salma@example.com',
    mobile: '01000000001',
    customer: 'CUST-001',
  }),
  resolvePatientByIdentifier: vi.fn().mockResolvedValue({
    patient: {
      name: 'PAT-001',
      patient_name: 'سلمى أحمد',
      email: 'salma@example.com',
      mobile: '01000000001',
      customer: 'CUST-001',
    },
  }),
}));

vi.mock('@/actions/catalog', () => ({
  getPatientPackageEntitlementsAction: vi.fn().mockResolvedValue([
    {
      id: 'ENT-1',
      patient_id: 'PAT-001',
      package_id: 'PKG-1',
      package_name: 'باقة رعاية',
      purchased_at: '2026-11-01',
      expires_at: '2027-02-01',
      initial_quotas: { new_visit: 4 },
      remaining_quotas: { new_visit: 4 },
      status: 'active',
    },
  ]),
}));

vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: vi.fn().mockResolvedValue({ companyName: 'NutriShift' }),
  },
}));

vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: () => 'tenant-default',
}));

vi.mock('@/lib/queue/client', () => ({
  getAppointmentQueue: () => ({ add: apptQueueAddMock }),
  getNotificationQueue: () => ({ add: notifQueueAddMock }),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: logAuditMock,
}));

vi.mock('@/modules/assessments/application/dispatch-assessment-link.service', () => ({
  AssessmentDispatcherService: class {
    generatePersonalizedAssessmentUrl() {
      return 'https://example.com/assess';
    }
  },
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo', () => ({
  assessmentDispatchRepository: {
    upsertInitial: vi.fn().mockResolvedValue({ dispatchStatus: 'sent' }),
  },
}));

vi.mock('@/modules/appointments/application/listeners/appointment-scheduled.listener', () => ({
  onAppointmentScheduledListener: vi.fn().mockResolvedValue(undefined),
}));

import { ERPNextApiError } from '@/lib/erpnext/client';
import { AppointmentDurationPersistenceError, ServiceConfigurationError } from '@/lib/errors';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { getAvailableSlots } from '@/modules/appointments/application/get-available-slots.action';

describe('US1: bookAppointment duration persistence & adjacent slot availability', () => {
  const storedAppointments: Array<Record<string, unknown>> = [];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-12T00:00:00+02:00'));
    vi.clearAllMocks();
    storedAppointments.length = 0;
    doctorBufferState.buffer_minutes = 0;

    redisGetMock.mockResolvedValue(null);
    redisSetMock.mockResolvedValue('OK');
    acquireSlotHoldMock.mockResolvedValue(true);
    releaseSlotHoldMock.mockResolvedValue(undefined);
    nextBookingSeqMock.mockResolvedValue(1);
    notifQueueAddMock.mockResolvedValue(undefined);
    apptQueueAddMock.mockResolvedValue(undefined);
    logAuditMock.mockResolvedValue(undefined);
    erpnextDeleteMock.mockResolvedValue({ message: 'ok' });
    erpnextPutMock.mockResolvedValue({ name: 'APT-ROLLBACK', status: 'Cancelled' });

    erpnextGetMock.mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('/api/resource/Appointment Type/Nutrition%20Consultation')) {
        if (endpoint.endsWith('Nutrition%20Consultation')) {
          return {
            name: 'Nutrition Consultation',
            appointment_type: 'Nutrition Consultation',
            default_duration: 30,
            allow_booking_for: 'Practitioner',
          };
        }
        throw new ERPNextApiError(404, endpoint);
      }
      if (endpoint.startsWith('/api/resource/Patient Appointment')) {
        return [...storedAppointments];
      }
      throw new ERPNextApiError(404, endpoint);
    });

    erpnextPostMock.mockImplementation(async (endpoint: string, _schema: unknown, body: Record<string, unknown>) => {
      if (endpoint === '/api/resource/Appointment Type') {
        return {
          name: body.appointment_type,
          appointment_type: body.appointment_type,
          default_duration: body.default_duration,
          allow_booking_for: body.allow_booking_for,
        };
      }
      if (endpoint === '/api/resource/Patient Appointment') {
        const name = `APT-000${storedAppointments.length + 1}`;
        const created = {
          name,
          patient: body.patient,
          patient_name: body.patient_name,
          appointment_date: body.appointment_date,
          appointment_time: body.appointment_time,
          status: 'Open',
          appointment_type: body.appointment_type,
          duration: body.duration,
          custom_duration_minutes: body.custom_duration_minutes,
          custom_catalog_item_id: body.custom_catalog_item_id,
          custom_price_snapshot: body.custom_price_snapshot,
          billing_item: body.billing_item,
          custom_confirmation_status: body.custom_confirmation_status,
          custom_payment_status: body.custom_payment_status,
        };
        storedAppointments.push(created);
        return created;
      }
      throw new Error(`Unexpected POST endpoint: ${endpoint}`);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('persists 15m appointment at 01:45 and keeps 02:00 available and bookable end-to-end', async () => {
    const first = await bookAppointment(
      {
        practitionerId: 'PRAC-1',
        patientId: 'PAT-001',
        services: [{ service_id: 'new_visit', quantity: 1, is_primary: true }],
        appointmentDate: '2026-11-12',
        slotStartTime: '01:45',
        currency: 'EGP',
      },
      'salma@example.com'
    );

    expect(first.durationMinutes).toBe(15);
    expect(first.serviceName).toBe('كشف جديد');
    expect(acquireSlotHoldMock).toHaveBeenCalledWith('PRAC-1', '2026-11-12', '01:45', expect.any(Number), 'salma@example.com', 15);
    expect(erpnextPostMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment',
      expect.anything(),
      expect.objectContaining({
        appointment_type: 'Nutrition Consultation - 15m',
        duration: 15,
        custom_duration_minutes: 15,
        custom_catalog_item_id: 'new_visit',
      })
    );

    const slotsResult = await getAvailableSlots({
      practitionerId: 'PRAC-1',
      catalogItemId: 'new_visit',
      appointmentDate: '2026-11-12',
    });

    const slot0145 = slotsResult.slots.find((s) => s.startTime === '01:45');
    const slot0200 = slotsResult.slots.find((s) => s.startTime === '02:00');
    expect(slot0145?.isAvailable).toBe(false);
    expect(slot0200?.isAvailable).toBe(true);
    expect(slot0200?.conflicts).toEqual([]);

    const second = await bookAppointment(
      {
        practitionerId: 'PRAC-1',
        patientId: 'PAT-001',
        services: [{ service_id: 'new_visit', quantity: 1, is_primary: true }],
        appointmentDate: '2026-11-12',
        slotStartTime: '02:00',
        currency: 'EGP',
      },
      'salma2@example.com'
    );

    expect(second.appointmentId).toBe('APT-0002');
    expect(second.durationMinutes).toBe(15);
  });

  it('persists 10m follow-up at 01:45 leaving 02:00 open under 0 buffer and blocking 02:00 under 10m buffer', async () => {
    await bookAppointment(
      {
        practitionerId: 'PRAC-1',
        patientId: 'PAT-001',
        services: [{ service_id: '1st_revisit', quantity: 1, is_primary: true }],
        appointmentDate: '2026-11-12',
        slotStartTime: '01:45',
        currency: 'EGP',
      },
      'salma@example.com'
    );

    expect(erpnextPostMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment',
      expect.anything(),
      expect.objectContaining({
        appointment_type: 'Nutrition Consultation - 10m',
        duration: 10,
        custom_duration_minutes: 10,
      })
    );

    const openSlots = await getAvailableSlots({
      practitionerId: 'PRAC-1',
      catalogItemId: '1st_revisit',
      appointmentDate: '2026-11-12',
    });
    expect(openSlots.slots.find((s) => s.startTime === '02:00')?.isAvailable).toBe(true);

    doctorBufferState.buffer_minutes = 10;
    const bufferedSlots = await getAvailableSlots({
      practitionerId: 'PRAC-1',
      catalogItemId: '1st_revisit',
      appointmentDate: '2026-11-12',
    });
    const blocked0200 = bufferedSlots.slots.find((s) => s.startTime === '02:00');
    expect(blocked0200?.isAvailable).toBe(false);
    expect(blocked0200?.conflicts[0]?.durationMinutes).toBe(10);
  });

  it('persists multi-service 25m duration and returns joined multi-service serviceName', async () => {
    const res = await bookAppointment(
      {
        practitionerId: 'PRAC-1',
        patientId: 'PAT-001',
        services: [
          { service_id: 'new_visit', quantity: 1, is_primary: true },
          { service_id: '1st_revisit', quantity: 1, is_primary: false },
        ],
        appointmentDate: '2026-11-12',
        slotStartTime: '01:00',
        currency: 'EGP',
      },
      'salma@example.com'
    );

    expect(res.durationMinutes).toBe(25);
    expect(res.serviceName).toBe('كشف جديد + متابعة أولى');
    expect(erpnextPostMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment',
      expect.anything(),
      expect.objectContaining({
        appointment_type: 'Nutrition Consultation - 25m',
        duration: 25,
        custom_duration_minutes: 25,
      })
    );
  });

  it('rejects 0-minute schedulable bookings with ServiceConfigurationError before touching ERPNext or entitlements', async () => {
    await expect(
      bookAppointment(
        {
          practitionerId: 'PRAC-1',
          patientId: 'PAT-001',
          services: [{ service_id: 'diet_sheet', quantity: 1, is_primary: true }],
          appointmentDate: '2026-11-12',
          slotStartTime: '01:00',
          currency: 'EGP',
        },
        'salma@example.com'
      )
    ).rejects.toThrow(ServiceConfigurationError);

    expect(erpnextPostMock).not.toHaveBeenCalled();
    expect(redisSetMock).not.toHaveBeenCalledWith(
      expect.stringContaining('clinic:entitlements:'),
      expect.anything()
    );
  });

  it('rolls back ERPNext record (with Cancelled fallback) before side effects when ERPNext overwrites duration to 30m', async () => {
    erpnextPostMock.mockImplementation(async (endpoint: string, _schema: unknown, body: Record<string, unknown>) => {
      if (endpoint === '/api/resource/Appointment Type') {
        return {
          name: body.appointment_type,
          default_duration: body.default_duration,
          allow_booking_for: 'Practitioner',
        };
      }
      return {
        name: 'APT-CORRUPT-30',
        appointment_type: body.appointment_type,
        duration: 30,
        custom_duration_minutes: null,
        custom_price_snapshot: null,
      };
    });
    erpnextDeleteMock.mockRejectedValueOnce(new ERPNextApiError(403, 'delete forbidden'));

    await expect(
      bookAppointment(
        {
          practitionerId: 'PRAC-1',
          patientId: 'PAT-001',
          services: [{ service_id: 'new_visit', quantity: 1, is_primary: true }],
          packageSubscriptionId: 'ENT-1',
          appointmentDate: '2026-11-12',
          slotStartTime: '01:45',
          currency: 'EGP',
        },
        'salma@example.com'
      )
    ).rejects.toThrow(AppointmentDurationPersistenceError);

    expect(erpnextDeleteMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-CORRUPT-30',
      expect.anything()
    );
    expect(erpnextPutMock).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-CORRUPT-30',
      expect.anything(),
      { status: 'Cancelled' }
    );
    expect(redisSetMock).not.toHaveBeenCalledWith(
      'clinic:entitlements:PAT-001',
      expect.anything()
    );
    expect(nextBookingSeqMock).not.toHaveBeenCalled();
    expect(apptQueueAddMock).not.toHaveBeenCalled();
    expect(notifQueueAddMock).not.toHaveBeenCalled();
    expect(logAuditMock).not.toHaveBeenCalled();
    expect(releaseSlotHoldMock).toHaveBeenCalledWith('PRAC-1', '2026-11-12', '01:45', 'salma@example.com');
  });
});
