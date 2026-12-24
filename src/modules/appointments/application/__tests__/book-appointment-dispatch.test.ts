import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPatientProfile: vi.fn(),
  getCatalogServicesFromCache: vi.fn(),
  getDoctorCustomizationsFromCache: vi.fn(),
  getClinicDefaults: vi.fn(),
  getPractitioner: vi.fn(),
  getPractitionerDaySchedule: vi.fn(),
  acquireSlotHold: vi.fn(),
  releaseSlotHold: vi.fn(),
  getBookedIntervals: vi.fn(),
  nextBookingSequence: vi.fn(),
  erpnextGet: vi.fn(),
  erpnextPost: vi.fn(),
  notifQueueAdd: vi.fn(),
  apptQueueAdd: vi.fn(),
  logAudit: vi.fn(),
  upsertInitial: vi.fn(),
  upsertForAppointmentForm: vi.fn(),
  resolveFormsForAppointment: vi.fn(),
  onAppointmentScheduledListener: vi.fn(),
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
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
}));
vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  getPractitioner: mocks.getPractitioner,
  resolveServiceUnit: vi.fn().mockReturnValue('Main'),
}));
vi.mock('@/modules/appointments/infrastructure/schedule.repo', () => ({
  getPractitionerDaySchedule: mocks.getPractitionerDaySchedule,
}));
vi.mock('@/modules/appointments/infrastructure/appointment.repo', () => ({
  getBookedIntervals: mocks.getBookedIntervals,
}));
vi.mock('@/modules/appointments/infrastructure/queue.cache', () => ({
  acquireSlotHold: mocks.acquireSlotHold,
  releaseSlotHold: mocks.releaseSlotHold,
  nextBookingSequence: mocks.nextBookingSequence,
}));
vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ...actual,
    erpnext: { post: mocks.erpnextPost, get: mocks.erpnextGet, put: vi.fn(), delete: vi.fn() },
  };
});
vi.mock('@/lib/queue/client', () => ({
  getNotificationQueue: () => ({ add: mocks.notifQueueAdd }),
  getAppointmentQueue: () => ({ add: mocks.apptQueueAdd }),
}));
vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));
vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'tenant-1',
  };
});
vi.mock('@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo', () => ({
  assessmentDispatchRepository: {
    upsertInitial: mocks.upsertInitial,
    upsertForAppointmentForm: mocks.upsertForAppointmentForm,
  },
}));
vi.mock('@/modules/assessments/application/rule-resolver.service', () => ({
  assessmentRuleResolverService: {
    resolveFormsForAppointment: mocks.resolveFormsForAppointment,
  },
}));
vi.mock('@/modules/appointments/application/listeners/appointment-scheduled.listener', () => ({
  onAppointmentScheduledListener: mocks.onAppointmentScheduledListener,
}));

import { bookAppointment } from '../book-appointment.action';

describe('bookAppointment outbound assessment dispatch (Spec 057 & Spec 061 US5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-001',
      patient_name: 'أمل محمود',
      mobile: '01012345678',
      email: 'amal@example.com',
      dob: '1995-01-01',
      sex: 'Female',
      customer: 'CUST-001',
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
    mocks.getDoctorCustomizationsFromCache.mockResolvedValue([]);
    mocks.getClinicDefaults.mockResolvedValue({ activePractitioners: [] });
    mocks.getPractitioner.mockResolvedValue({
      name: 'DOC-1',
      practitioner_name: 'د. كريم',
      department: 'Nutrition',
    });
    mocks.getPractitionerDaySchedule.mockResolvedValue([{ start: '09:00', end: '17:00' }]);
    mocks.acquireSlotHold.mockResolvedValue(true);
    mocks.getBookedIntervals.mockResolvedValue([]);
    mocks.nextBookingSequence.mockResolvedValue(4);
    mocks.erpnextGet.mockResolvedValue({
      name: 'Nutrition Consultation',
      appointment_type: 'Nutrition Consultation',
      default_duration: 30,
      allow_booking_for: 'Practitioner',
    });
    mocks.erpnextPost.mockResolvedValue({
      name: 'APT-2026-0999',
      appointment_type: 'Nutrition Consultation',
      duration: 30,
      custom_duration_minutes: 30,
      custom_catalog_item_id: 'SRV-1',
      custom_price_snapshot: '{"snapshot_id":"snap-dispatch"}',
    });
    mocks.upsertInitial.mockResolvedValue({ dispatchStatus: 'pending' });
    mocks.upsertForAppointmentForm.mockResolvedValue({ dispatchStatus: 'pending' });
    mocks.resolveFormsForAppointment.mockResolvedValue([
      {
        formId: 'primary_diet_v1',
        baseUrl: 'https://forms.nutrishift.com/t/primary_diet_v1',
        urlParams: {
          codeKey: 'code',
          appointmentKey: 'appointment',
          phoneKey: 'phone',
          nameKey: 'name',
        },
        formSchema: {
          sections: [],
          prefillBindings: [
            { source: 'patientEmail', urlParamKey: 'email' },
            { source: 'age', urlParamKey: 'age' },
            { source: 'gender', urlParamKey: 'gender' },
          ],
        },
        ruleId: 'rule_1',
        ruleName: 'Primary Rule',
        assignmentMode: 'auto_on_booking',
        dispatchChannels: ['whatsapp'],
        priority: 10,
      },
      {
        formId: 'followup_diet_v1',
        baseUrl: 'https://forms.nutrishift.com/t/followup_diet_v1',
        ruleId: 'rule_2',
        ruleName: 'Followup Rule',
        assignmentMode: 'auto_attach_manual_send',
        dispatchChannels: ['whatsapp'],
        priority: 20,
      },
    ]);
    mocks.onAppointmentScheduledListener.mockResolvedValue(undefined);
  });

  it('resolves multi-form assignments, attaches both via upsertForAppointmentForm, and auto-dispatches only auto_on_booking forms', async () => {
    const res = await bookAppointment(
      {
        practitionerId: 'DOC-1',
        patientId: 'PAT-001',
        catalogItemId: 'SRV-1',
        appointmentDate: '2026-11-20',
        slotStartTime: '14:00',
      },
      'amal@example.com'
    );

    expect(res.appointmentId).toBe('APT-2026-0999');
    expect(res.assessmentUrl).toContain('primary_diet_v1');
    expect(res.assessmentUrl).toContain('code=PAT-001');
    expect(res.assessmentUrl).toContain('appointment=APT-2026-0999');
    expect(res.assessmentUrl).toContain('email=amal%40example.com');
    expect(res.assessmentUrl).toContain('gender=Female');

    // Asserts serviceType is passed to rule resolver to avoid missing rules
    expect(mocks.resolveFormsForAppointment).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceId: 'SRV-1',
        serviceType: 'consultation',
        serviceTypes: ['consultation'],
      })
    );

    // Both forms should be persisted to dispatches
    expect(mocks.upsertForAppointmentForm).toHaveBeenCalledTimes(2);
    expect(mocks.upsertForAppointmentForm).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-2026-0999',
        formId: 'primary_diet_v1',
        assignmentSource: 'rule_auto',
      })
    );
    expect(mocks.upsertForAppointmentForm).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-2026-0999',
        formId: 'followup_diet_v1',
        assignmentSource: 'rule_auto',
      })
    );

    // ONLY the auto_on_booking form should trigger onAppointmentScheduledListener
    expect(mocks.onAppointmentScheduledListener).toHaveBeenCalledTimes(1);
    expect(mocks.onAppointmentScheduledListener).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-2026-0999',
        formId: 'primary_diet_v1',
        patientId: 'PAT-001',
      })
    );

    expect(mocks.notifQueueAdd).toHaveBeenCalledWith(
      'appointment_booked',
      expect.objectContaining({
        templateData: expect.objectContaining({
          bookingSequenceNumber: '4',
          assessmentUrl: res.assessmentUrl,
        }),
      })
    );
  });

  it('attaches nutrishift-food-recall-72h in pending status with auto_attach_manual_send without auto-dispatching it', async () => {
    mocks.resolveFormsForAppointment.mockResolvedValueOnce([
      {
        formId: 'nutrishift-food-recall-72h',
        ruleId: 'rule_seed_food_recall_auto_attach',
        ruleName: 'استدعاء الوجبات (72 ساعة) — إرفاق تلقائي بالموعد وإرسال يدوي',
        assignmentMode: 'auto_attach_manual_send',
        dispatchChannels: ['whatsapp'],
        priority: 45,
      },
    ]);

    const res = await bookAppointment(
      {
        practitionerId: 'DOC-1',
        patientId: 'PAT-001',
        catalogItemId: 'SRV-1',
        appointmentDate: '2026-11-20',
        slotStartTime: '14:00',
      },
      'amal@example.com'
    );

    expect(res.appointmentId).toBe('APT-2026-0999');
    expect(mocks.upsertForAppointmentForm).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-2026-0999',
        formId: 'nutrishift-food-recall-72h',
        assignmentSource: 'rule_auto',
      })
    );

    // Because assignmentMode is auto_attach_manual_send, auto-listener MUST NOT be invoked
    expect(mocks.onAppointmentScheduledListener).not.toHaveBeenCalled();
  });
});
