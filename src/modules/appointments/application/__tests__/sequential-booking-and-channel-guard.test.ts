import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPatientProfile: vi.fn(),
  getCatalogServicesFromCache: vi.fn(),
  getCatalogItems: vi.fn(),
  getDoctorCustomizationsFromCache: vi.fn(),
  getClinicDefaults: vi.fn(),
  getPractitioner: vi.fn(),
  getPractitionerDaySchedule: vi.fn(),
  getBookedIntervals: vi.fn(),
  getActiveHolds: vi.fn(),
  getActiveHoldIntervals: vi.fn(),
  getDoctorBreaks: vi.fn(),
  acquireSlotHold: vi.fn(),
  releaseSlotHold: vi.fn(),
  nextBookingSequence: vi.fn(),
  acquireSequentialPeriodLock: vi.fn(),
  releaseSequentialPeriodLock: vi.fn(),
  nextSequentialPeriodTurn: vi.fn(),
  getSequentialPeriodTurnFloor: vi.fn(),
  erpnextGet: vi.fn(),
  erpnextPost: vi.fn(),
  logAudit: vi.fn(),
  resolveFormsForAppointment: vi.fn(),
  getActiveCompanyProfile: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
  resolvePatientByIdentifier: vi.fn(),
}));
vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getCatalogServicesFromCache: mocks.getCatalogServicesFromCache,
  getDoctorCustomizationsFromCache: mocks.getDoctorCustomizationsFromCache,
  getServiceDiscountRulesFromCache: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: mocks.getCatalogItems,
  getPractitionerOverrides: vi.fn().mockResolvedValue([]),
  getLocalPractitionerOverride: vi.fn().mockReturnValue(undefined),
}));
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
}));
vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  getPractitioner: mocks.getPractitioner,
  resolveServiceUnit: vi.fn().mockReturnValue('Main'),
}));
vi.mock('@/modules/appointments/infrastructure/schedule.repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/appointments/infrastructure/schedule.repo')>();
  return {
    ...actual,
    getPractitionerDaySchedule: mocks.getPractitionerDaySchedule,
  };
});
vi.mock('@/modules/appointments/infrastructure/appointment.repo', () => ({
  getBookedIntervals: mocks.getBookedIntervals,
}));
vi.mock('@/modules/appointments/infrastructure/queue.cache', () => ({
  acquireSlotHold: mocks.acquireSlotHold,
  releaseSlotHold: mocks.releaseSlotHold,
  nextBookingSequence: mocks.nextBookingSequence,
  acquireSequentialPeriodLock: mocks.acquireSequentialPeriodLock,
  releaseSequentialPeriodLock: mocks.releaseSequentialPeriodLock,
  nextSequentialPeriodTurn: mocks.nextSequentialPeriodTurn,
  getSequentialPeriodTurnFloor: mocks.getSequentialPeriodTurnFloor,
  getActiveHolds: mocks.getActiveHolds,
  getActiveHoldIntervals: mocks.getActiveHoldIntervals,
}));
vi.mock('@/modules/roster/infrastructure/roster-cache.repo', () => ({
  rosterCacheRepo: {
    getDoctorBreaks: mocks.getDoctorBreaks,
  },
}));
vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ...actual,
    erpnext: { post: mocks.erpnextPost, get: mocks.erpnextGet, put: vi.fn(), delete: vi.fn() },
  };
});
vi.mock('@/lib/queue/client', () => ({
  getNotificationQueue: () => ({ add: vi.fn() }),
  getAppointmentQueue: () => ({ add: vi.fn() }),
}));
vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));
vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: mocks.getActiveCompanyProfile,
  },
}));
vi.mock('@/modules/assessments/application/rule-resolver.service', () => ({
  assessmentRuleResolverService: {
    resolveFormsForAppointment: mocks.resolveFormsForAppointment,
  },
}));
vi.mock('@/lib/timezone', () => ({
  getClinicToday: () => '2026-12-10',
  getClinicNowMinutes: () => 8 * 60,
}));

import { bookAppointment } from '../book-appointment.action';
import { getAvailableSlots } from '../get-available-slots.action';
import { SlotUnavailableError } from '@/lib/errors';

describe('sequential booking and channel guard enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-100',
      patient_name: 'سارة أحمد',
      mobile: '01000000001',
      email: 'sara@example.com',
    });
    mocks.getCatalogServicesFromCache.mockResolvedValue([
      {
        id: 'SRV-1',
        item_code: 'SRV-1',
        item_name: 'كشف تغذية',
        service_type: 'consultation',
        duration_minutes: 30,
        standard_rate_egp: 500,
      },
    ]);
    mocks.getCatalogItems.mockResolvedValue([]);
    mocks.getDoctorCustomizationsFromCache.mockResolvedValue([]);
    mocks.getClinicDefaults.mockResolvedValue({
      activePractitioners: [],
      defaultAppointmentType: 'Nutrition Consultation',
      bookingPolicies: {
        leadTimeMinutesByChannel: {
          staff: 0,
          patient_portal: 30,
          public: 30,
        },
      },
    });
    mocks.getPractitioner.mockResolvedValue({
      name: 'DOC-1',
      practitioner_name: 'د. كريم',
      department: 'Nutrition',
    });
    mocks.getActiveHolds.mockResolvedValue(new Map());
    mocks.getActiveHoldIntervals.mockResolvedValue([]);
    mocks.getDoctorBreaks.mockResolvedValue([]);
    mocks.acquireSlotHold.mockResolvedValue(true);
    mocks.acquireSequentialPeriodLock.mockResolvedValue(true);
    mocks.nextBookingSequence.mockResolvedValue(1);
    mocks.nextSequentialPeriodTurn.mockResolvedValue(3);
    mocks.getSequentialPeriodTurnFloor.mockResolvedValue(2);
    mocks.getActiveCompanyProfile.mockResolvedValue({ companyName: 'NutriShift' });
    mocks.resolveFormsForAppointment.mockResolvedValue([]);
    mocks.erpnextGet.mockResolvedValue({
      name: 'Nutrition Consultation',
      appointment_type: 'Nutrition Consultation',
      default_duration: 30,
      allow_booking_for: 'Practitioner',
    });
    mocks.erpnextPost.mockImplementation(async (_url: string, _schema: unknown, payload: Record<string, unknown>) => ({
      name: 'APT-SEQ-001',
      appointment_type: payload.appointment_type,
      duration: payload.duration,
      custom_duration_minutes: payload.custom_duration_minutes,
      custom_catalog_item_id: payload.custom_catalog_item_id,
      custom_price_snapshot: payload.custom_price_snapshot,
    }));
  });

  it('books a sequential turn, writes position_in_queue & snapshot metadata, and releases period lock', async () => {
    mocks.getPractitionerDaySchedule.mockResolvedValue([
      {
        fromTime: '09:00',
        toTime: '13:00',
        periodIndex: 0,
        periodName: 'فترة الدور الصباحية',
        bookingMode: 'sequential',
        maxSequentialCapacity: 10,
        onlineAccess: 'all_hours',
      },
    ]);
    mocks.getBookedIntervals.mockResolvedValue([
      { startMinutes: 540, endMinutes: 570, periodIndex: 0, sequentialTurnNumber: 1, bookingChannel: 'staff' },
      { startMinutes: 570, endMinutes: 600, periodIndex: 0, sequentialTurnNumber: 2, bookingChannel: 'public' },
    ]);

    const res = await bookAppointment(
      {
        practitionerId: 'DOC-1',
        patientId: 'PAT-100',
        catalogItemId: 'SRV-1',
        appointmentDate: '2026-12-15',
        slotStartTime: '10:00',
        periodIndex: 0,
        bookingChannel: 'patient_portal',
      },
      'sara@example.com'
    );

    expect(res.bookingMode).toBe('sequential');
    expect(res.sequentialTurnNumber).toBe(3);
    expect(res.bookingSequenceNumber).toBe(3);
    expect(res.scheduledStartTime).toBe('10:00');
    expect(mocks.acquireSequentialPeriodLock).toHaveBeenCalledWith('DOC-1', '2026-12-15', 0);
    expect(mocks.releaseSequentialPeriodLock).toHaveBeenCalledWith('DOC-1', '2026-12-15', 0);
    expect(mocks.acquireSlotHold).not.toHaveBeenCalled();

    const postedPayload = mocks.erpnextPost.mock.calls[0][2] as Record<string, unknown>;
    expect(postedPayload.position_in_queue).toBe(3);
    const snapshot = JSON.parse(String(postedPayload.custom_price_snapshot)) as Record<string, unknown>;
    expect(snapshot.booking_mode).toBe('sequential');
    expect(snapshot.sequential_turn_number).toBe(3);
    expect(snapshot.period_index).toBe(0);
    expect(snapshot.booking_channel).toBe('patient_portal');
  });

  it('rejects sequential booking when onlineMaxCapacity is exhausted even if staff capacity remains', async () => {
    mocks.getPractitionerDaySchedule.mockResolvedValue([
      {
        fromTime: '09:00',
        toTime: '13:00',
        periodIndex: 0,
        bookingMode: 'sequential',
        maxSequentialCapacity: 10,
        onlineAccess: 'all_hours',
        onlineMaxCapacity: 2,
      },
    ]);
    mocks.getBookedIntervals.mockResolvedValue([
      { startMinutes: 540, endMinutes: 570, periodIndex: 0, sequentialTurnNumber: 1, bookingChannel: 'public' },
      { startMinutes: 570, endMinutes: 600, periodIndex: 0, sequentialTurnNumber: 2, bookingChannel: 'patient_portal' },
    ]);

    await expect(
      bookAppointment(
        {
          practitionerId: 'DOC-1',
          patientId: 'PAT-100',
          catalogItemId: 'SRV-1',
          appointmentDate: '2026-12-15',
          slotStartTime: '10:00',
          periodIndex: 0,
          bookingChannel: 'public',
        },
        'sara@example.com'
      )
    ).rejects.toThrow(SlotUnavailableError);

    expect(mocks.releaseSequentialPeriodLock).toHaveBeenCalledWith('DOC-1', '2026-12-15', 0);
  });

  it('rejects portal/public booking for staff_only or outside custom_window while permitting staff', async () => {
    mocks.getPractitionerDaySchedule.mockResolvedValue([
      {
        fromTime: '09:00',
        toTime: '17:00',
        periodIndex: 0,
        bookingMode: 'time_slotted',
        onlineAccess: 'custom_window',
        onlineFromTime: '12:00',
        onlineToTime: '14:00',
      },
    ]);
    mocks.getBookedIntervals.mockResolvedValue([]);

    await expect(
      bookAppointment(
        {
          practitionerId: 'DOC-1',
          patientId: 'PAT-100',
          catalogItemId: 'SRV-1',
          appointmentDate: '2026-12-15',
          slotStartTime: '10:00',
          bookingChannel: 'public',
        },
        'sara@example.com'
      )
    ).rejects.toThrow(SlotUnavailableError);

    const staffRes = await bookAppointment(
      {
        practitionerId: 'DOC-1',
        patientId: 'PAT-100',
        catalogItemId: 'SRV-1',
        appointmentDate: '2026-12-15',
        slotStartTime: '10:00',
        bookingChannel: 'staff',
      },
      'sara@example.com'
    );
    expect(staffRes.appointmentId).toBe('APT-SEQ-001');
  });

  it('returns isDayOff=false with empty slots when all working periods are staff_only for online channels', async () => {
    mocks.getPractitionerDaySchedule.mockResolvedValue([
      {
        fromTime: '09:00',
        toTime: '17:00',
        periodIndex: 0,
        bookingMode: 'sequential',
        maxSequentialCapacity: 15,
        onlineAccess: 'staff_only',
      },
    ]);

    const res = await getAvailableSlots({
      practitionerId: 'DOC-1',
      date: '2026-12-15',
      durationMinutes: 30,
      bookingChannel: 'public',
    });

    expect(res.isDayOff).toBe(false);
    expect(res.slots).toEqual([]);
    expect(res.availableSlotsCount).toBe(0);
  });
});
