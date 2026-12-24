import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  requireAuth: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  bookAppointment: vi.fn(),
  getPatientProfile: vi.fn(),
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  getActiveCompanyProfile: vi.fn(),
  resolveIncomeAccount: vi.fn(),
  resolvePaymentAccount: vi.fn(),
  logAudit: vi.fn(),
  compileReceiptData: vi.fn(),
  getDoctorCustomizationsFromCache: vi.fn(),
  getClinicDefaults: vi.fn(),
  loadCatalogNameMap: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
  requireAuth: mocks.requireAuth,
}));

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ...actual,
    erpnext: {
      get: mocks.erpGet,
      post: mocks.erpPost,
      put: mocks.erpPut,
    },
  };
});

vi.mock('@/lib/erpnext/services', () => ({
  syncMemberWithERPNext: vi.fn(),
  getPatientProfile: mocks.getPatientProfile,
  getPatientInvoices: vi.fn(),
}));

vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: mocks.getActiveCompanyProfile,
    resolveIncomeAccount: mocks.resolveIncomeAccount,
    resolvePaymentAccount: mocks.resolvePaymentAccount,
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));

vi.mock('@/modules/admin/financial', () => ({
  getFinancialOverview: vi.fn(),
  getSalesInvoicesList: vi.fn(),
  getDailyShiftSummary: vi.fn(),
  saveDailyShiftCloseout: vi.fn(),
  compileReceiptData: mocks.compileReceiptData,
}));

vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getCatalogServicesFromCache: vi.fn().mockResolvedValue([]),
  getDoctorCustomizationsFromCache: mocks.getDoctorCustomizationsFromCache,
  getServiceDiscountRulesFromCache: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/modules/catalog/infrastructure/catalog-name-map', () => ({
  loadCatalogNameMap: mocks.loadCatalogNameMap,
}));

vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
  updateClinicDefaults: vi.fn(),
}));

vi.mock('@/modules/appointments/application/book-appointment.action', () => ({
  bookAppointment: mocks.bookAppointment,
}));

import {
  receptionBookAppointmentAction,
  getAppointmentsListAction,
} from '@/actions/admin';
import { bookAppointmentAction } from '@/actions/appointments';
import { buildQuickBookingFormSuccessData } from '@/components/admin/QuickBookingForm';

describe('Appointments View — End-to-End Form Filling, Booking & Portal Insertion', () => {
  const dummyDefaults = {
    branches: [
      {
        id: 'br_main',
        code: 'MDI',
        nameAr: 'عيادة نيوتري شيفت الرئيسية',
        nameEn: 'NutriShift Main Clinic',
        isPrimary: true,
        isActive: true,
        city: 'Cairo',
      },
    ],
    defaultAppointmentDurationMinutes: 30,
    activePractitioners: [
      {
        id: 'dr-mahmoud-mostafa',
        name: 'د. محمود مصطفى',
        specialty: 'تغذية علاجية',
        active: true,
      },
    ],
  } as unknown as ClinicDefaults;

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requireStaff.mockResolvedValue({
      email: 'staff@nutrishift.eg',
      name: 'موظف الاستقبال',
      staffRole: 'receptionist',
    });

    mocks.getClinicDefaults.mockResolvedValue(dummyDefaults);
    mocks.getDoctorCustomizationsFromCache.mockResolvedValue({});
    mocks.loadCatalogNameMap.mockResolvedValue(
      new Map([
        ['CONS-INITIAL', 'كشف تغذية أولى'],
        ['CONS-FOLLOWUP', 'استشارة متابعة دورية'],
      ])
    );

    mocks.getActiveCompanyProfile.mockResolvedValue({
      companyName: 'Nutrishift Clinic',
      abbr: 'NC',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NC',
    });
    mocks.resolveIncomeAccount.mockReturnValue('4110 - Consultation Income - NC');
    mocks.resolvePaymentAccount.mockReturnValue('1110 - Cash - NC');
    mocks.logAudit.mockResolvedValue(undefined);
    mocks.erpPut.mockResolvedValue({});
  });

  describe('Single Patient Appointment Booking Flow in Appointments Desk', () => {
    it('successfully fills the form for one patient and inserts appointment into portal desk directory', async () => {
      // 1. Arrange: Simulated patient data selected in form
      const patientFormInput = {
        patientId: 'PAT-2026-0042',
        patientName: 'أحمد محمود مصطفى',
        patientEmail: 'ahmed.m@example.com',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'CONS-INITIAL',
        appointmentDate: '2026-11-25',
        slotStartTime: '11:30',
        currency: 'EGP' as const,
        isConfirmed: true,
        custom_modality: 'In-Clinic' as const,
        notes: 'مريض سمنة مفرطة - أول زيارة للعيادة',
        financialSnapshot: {
          serviceFeeGross: 600,
          discountType: 'none' as const,
          discountValue: 0,
          discountAmount: 0,
          netAmount: 600,
          paidAmount: 600,
          remainingBalance: 0,
          currency: 'EGP' as const,
          paymentMode: 'Cash' as const,
          paymentStatus: 'Paid' as const,
        },
      };

      // Mock bookAppointment returning created appointment details
      mocks.bookAppointment.mockResolvedValueOnce({
        appointmentId: 'APT-2026-0999',
        patientId: patientFormInput.patientId,
        bookingSequenceNumber: 3,
        serviceName: 'كشف تغذية أولى',
        durationMinutes: 30,
        scheduledStartTime: '11:30',
        priceSnapshot: { applied_amount: 600, currency: 'EGP' },
        assessmentUrl: 'https://portal.nutri-shift.com/assess/APT-2026-0999',
        assessmentDispatchStatus: 'sent',
      });

      mocks.getPatientProfile.mockResolvedValueOnce({
        name: patientFormInput.patientId,
        patient_name: patientFormInput.patientName,
        customer: 'CUST-2026-0042',
      });

      // Mock erpGet for collectAppointmentPaymentAction fetching appointment doc
      mocks.erpGet.mockResolvedValueOnce({
        name: 'APT-2026-0999',
        patient: 'PAT-2026-0042',
        billing_item: 'CONS-INITIAL',
        custom_fee_gross: 600,
        custom_discount_amount: 0,
        custom_net_amount: 600,
        paid_amount: 0,
      });

      // Mock erpPost for Sales Invoice & Payment Entry creation
      mocks.erpPost
        .mockResolvedValueOnce({ name: 'SINV-2026-0999' })
        .mockResolvedValueOnce({ name: 'PAY-2026-0999' });

      // 2. Act: Submit form via receptionBookAppointmentAction
      const bookRes = await receptionBookAppointmentAction(patientFormInput);

      // 3. Assert: Verify booking action succeeded with expected details
      expect(bookRes.success).toBe(true);
      if (bookRes.success) {
        expect(bookRes.appointmentId).toBe('APT-2026-0999');
        expect(bookRes.patientId).toBe('PAT-2026-0042');
        expect(bookRes.queueToken).toBe(3);
        expect(bookRes.durationMinutes).toBe(30);
        expect(bookRes.serviceName).toBe('كشف تغذية أولى');
        expect(bookRes.paidAmount).toBe(600);
      }

      // Verify bookAppointment was invoked with canonical parameters
      expect(mocks.bookAppointment).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: 'PAT-2026-0042',
          practitionerId: 'dr-mahmoud-mostafa',
          catalogItemId: 'CONS-INITIAL',
          appointmentDate: '2026-11-25',
          slotStartTime: '11:30',
          currency: 'EGP',
          custom_confirmation_status: 'Confirmed',
          custom_modality: 'In-Clinic',
          notes: 'مريض سمنة مفرطة - أول زيارة للعيادة',
        }),
        'ahmed.m@example.com'
      );

      // Verify cache invalidation occurred to update portal views immediately
      expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-appointment', { expire: 0 });
      expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/appointments');

      // 4. Act: Build success view data matching QuickBookingForm
      const successData = buildQuickBookingFormSuccessData({
        res: bookRes as unknown as { appointmentId: string; queueToken?: number; serviceName?: string; durationMinutes?: number; scheduledTime?: string; paidAmount?: number; currency?: string },
        selectedPatient: {
          patientId: patientFormInput.patientId,
          patientName: patientFormInput.patientName,
          email: patientFormInput.patientEmail,
          phone: '01012345678',
        },
        practitionerId: patientFormInput.practitionerId,
        practitionerName: 'د. محمود مصطفى',
        practitionerSpecialty: 'تغذية علاجية',
        selectedCatalogItemId: patientFormInput.catalogItemId,
        totalDurationMinutes: 30,
        selectedDate: patientFormInput.appointmentDate,
        selectedSlot: patientFormInput.slotStartTime,
        branch: 'عيادة نيوتري شيفت الرئيسية',
        modality: 'In-Clinic',
        notes: patientFormInput.notes,
      });

      expect(successData.appointmentId).toBe('APT-2026-0999');
      expect(successData.patientName).toBe('أحمد محمود مصطفى');
      expect(successData.queueToken).toBe(3);
      expect(successData.modality).toBe('In-Clinic');

      // 5. Query verification: Simulate appointments desk querying the directory
      // Mock erpGet returning the newly inserted appointment in ERPNext Patient Appointment list
      mocks.erpGet.mockResolvedValueOnce([
        {
          name: 'APT-2026-0999',
          patient: 'PAT-2026-0042',
          patient_name: 'أحمد محمود مصطفى',
          appointment_date: '2026-11-25',
          appointment_time: '11:30:00',
          practitioner: 'dr-mahmoud-mostafa',
          practitioner_name: 'د. محمود مصطفى',
          status: 'Open',
          position_in_queue: 3,
          duration: 30,
          custom_duration_minutes: 30,
          billing_item: 'CONS-INITIAL',
          custom_catalog_item_id: 'CONS-INITIAL',
          custom_fee_gross: 600,
          custom_net_amount: 600,
          paid_amount: 600,
          custom_payment_status: 'Paid',
          custom_payment_mode: 'Cash',
          custom_confirmation_status: 'Confirmed',
          notes: 'مريض سمنة مفرطة - أول زيارة للعيادة',
        },
      ]);

      const directoryResult = await getAppointmentsListAction({ date: '2026-11-25' });

      expect(directoryResult.success).toBe(true);
      expect(directoryResult.appointments).toHaveLength(1);

      const inserted = directoryResult.appointments[0];
      expect(inserted.id).toBe('APT-2026-0999');
      expect(inserted.patientId).toBe('PAT-2026-0042');
      expect(inserted.patientName).toBe('أحمد محمود مصطفى');
      expect(inserted.practitionerName).toBe('د. محمود مصطفى');
      expect(inserted.appointmentDate).toBe('2026-11-25');
      expect(inserted.appointmentTime).toBe('11:30:00');
      expect(inserted.queueSequence).toBe(3);
      expect(inserted.duration).toBe(30);
      expect(inserted.paymentStatus).toBe('Paid');
      expect(inserted.confirmationStatus).toBe('Confirmed');
      expect(inserted.status).toBe('Open');
    });

    it('correctly handles Telehealth modality with meeting link when filled in form', async () => {
      const telehealthFormInput = {
        patientId: 'PAT-2026-0099',
        patientName: 'مريم علي حسن',
        patientEmail: 'mariam@example.com',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'CONS-FOLLOWUP',
        appointmentDate: '2026-11-26',
        slotStartTime: '15:00',
        currency: 'EGP' as const,
        isConfirmed: true,
        custom_modality: 'Telehealth' as const,
        custom_meeting_link: 'https://meet.google.com/xyz-abcd-efg',
        notes: 'متابعة عبر الإنترنت',
      };

      mocks.bookAppointment.mockResolvedValueOnce({
        appointmentId: 'APT-2026-TELE-01',
        patientId: telehealthFormInput.patientId,
        bookingSequenceNumber: 1,
        serviceName: 'استشارة متابعة دورية',
        durationMinutes: 20,
        scheduledStartTime: '15:00',
        priceSnapshot: { applied_amount: 300, currency: 'EGP' },
      });

      mocks.getPatientProfile.mockResolvedValueOnce({
        name: telehealthFormInput.patientId,
        patient_name: telehealthFormInput.patientName,
      });

      const res = await receptionBookAppointmentAction(telehealthFormInput);

      expect(res.success).toBe(true);
      expect(mocks.bookAppointment).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: 'PAT-2026-0099',
          custom_modality: 'Telehealth',
          custom_meeting_link: 'https://meet.google.com/xyz-abcd-efg',
        }),
        'mariam@example.com'
      );
    });

    it('fails loud when appointment booking is attempted with missing or invalid parameters', async () => {
      // Missing practitioner or slot should be rejected
      mocks.bookAppointment.mockRejectedValueOnce(
        new Error('Either services or catalogItemId must be provided')
      );

      const invalidInput = {
        patientId: 'PAT-2026-0001',
        patientName: 'مجهول',
        patientEmail: 'unknown@example.com',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: '',
        appointmentDate: '2026-11-25',
        slotStartTime: '10:00',
      };

      const res = await receptionBookAppointmentAction(invalidInput);
      expect(res.success).toBe(false);
      expect(res.error).toBeDefined();
    });

    it('correctly handles multi-service lines (consultation + inbody add-on) filled in form', async () => {
      const multiServiceInput = {
        patientId: 'PAT-2026-0088',
        patientName: 'خالد عبد الرحمن',
        patientEmail: 'khaled@example.com',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'CONS-INITIAL',
        services: [
          { service_id: 'CONS-INITIAL', quantity: 1, is_primary: true },
          { service_id: 'INBODY-SCAN', quantity: 1, is_primary: false },
        ],
        appointmentDate: '2026-11-27',
        slotStartTime: '12:00',
        currency: 'EGP' as const,
        isConfirmed: true,
        custom_modality: 'In-Clinic' as const,
      };

      mocks.bookAppointment.mockResolvedValueOnce({
        appointmentId: 'APT-2026-MULTI-01',
        patientId: multiServiceInput.patientId,
        bookingSequenceNumber: 5,
        serviceName: 'كشف تغذية أولى + فحص إنبادي',
        durationMinutes: 45,
        scheduledStartTime: '12:00',
        priceSnapshot: { applied_amount: 850, currency: 'EGP' },
      });

      mocks.getPatientProfile.mockResolvedValueOnce({
        name: multiServiceInput.patientId,
        patient_name: multiServiceInput.patientName,
      });

      const res = await receptionBookAppointmentAction(multiServiceInput);

      expect(res.success).toBe(true);
      expect(mocks.bookAppointment).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: 'PAT-2026-0088',
          services: [
            { service_id: 'CONS-INITIAL', quantity: 1, is_primary: true },
            { service_id: 'INBODY-SCAN', quantity: 1, is_primary: false },
          ],
        }),
        'khaled@example.com'
      );
      if (res.success) {
        expect(res.appointmentId).toBe('APT-2026-MULTI-01');
        expect(res.durationMinutes).toBe(45);
        expect(res.serviceName).toBe('كشف تغذية أولى + فحص إنبادي');
      }
    });

    it('correctly handles package subscription entitlement booking with zero copay', async () => {
      const packageInput = {
        patientId: 'PAT-2026-PKG-01',
        patientName: 'ياسمين طارق',
        patientEmail: 'yasmin@example.com',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'CONS-FOLLOWUP',
        packageSubscriptionId: 'SUB-INTENSIVE-3M',
        appointmentDate: '2026-11-28',
        slotStartTime: '16:30',
        currency: 'EGP' as const,
        isConfirmed: true,
        custom_modality: 'In-Clinic' as const,
        financialSnapshot: {
          serviceFeeGross: 300,
          discountType: 'none' as const,
          discountValue: 0,
          discountAmount: 0,
          netAmount: 0,
          paidAmount: 0,
          remainingBalance: 0,
          currency: 'EGP' as const,
          paymentStatus: 'Paid' as const,
        },
      };

      mocks.bookAppointment.mockResolvedValueOnce({
        appointmentId: 'APT-2026-PKG-01',
        patientId: packageInput.patientId,
        bookingSequenceNumber: 2,
        serviceName: 'استشارة متابعة دورية (ضمن الباقة)',
        durationMinutes: 20,
        scheduledStartTime: '16:30',
        priceSnapshot: { applied_amount: 0, currency: 'EGP' },
      });

      mocks.getPatientProfile.mockResolvedValueOnce({
        name: packageInput.patientId,
        patient_name: packageInput.patientName,
      });

      const res = await receptionBookAppointmentAction(packageInput);

      expect(res.success).toBe(true);
      expect(mocks.bookAppointment).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: 'PAT-2026-PKG-01',
          packageSubscriptionId: 'SUB-INTENSIVE-3M',
        }),
        'yasmin@example.com'
      );
      if (res.success) {
        expect(res.appointmentId).toBe('APT-2026-PKG-01');
        expect(res.paidAmount).toBe(0);
      }
    });

    it('correctly books appointment from patient portal modal and returns populated appointment for portal view insertion', async () => {
      mocks.requireAuth.mockResolvedValueOnce({
        email: 'patient.portal@example.com',
        patientId: 'PAT-PORTAL-01',
        name: 'كريم حسام الدين',
      });

      mocks.bookAppointment.mockResolvedValueOnce({
        appointmentId: 'APT-PORTAL-001',
        patientId: 'PAT-PORTAL-01',
        patientName: 'كريم حسام الدين',
        practitionerName: 'د. محمود مصطفى',
        bookingSequenceNumber: 7,
        serviceName: 'كشف تغذية أولى',
        durationMinutes: 30,
        appointmentDate: '2026-11-30',
        scheduledStartTime: '13:00',
        priceSnapshot: { applied_amount: 500, currency: 'EGP' },
        assessmentUrl: 'https://portal.nutri-shift.com/assess/APT-PORTAL-001',
        assessmentDispatchStatus: 'sent',
      });

      const portalBookingInput = {
        practitionerId: 'dr-mahmoud-mostafa',
        itemId: 'CONS-INITIAL',
        date: '2026-11-30',
        startTime: '13:00',
        currency: 'EGP' as const,
        notes: 'حجز مباشر من البوابة',
      };

      const res = await bookAppointmentAction(portalBookingInput);

      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.appointmentId).toBe('APT-PORTAL-001');
        expect(res.queueToken).toBe(7);
        expect(res.durationMinutes).toBe(30);
        expect(res.appointment).toBeDefined();
        expect(res.appointment.patientId).toBe('PAT-PORTAL-01');
        expect(res.appointment.patientName).toBe('كريم حسام الدين');
        expect(res.appointment.practitionerName).toBe('د. محمود مصطفى');
        expect(res.appointment.appointmentDate).toBe('2026-11-30');
        expect(res.appointment.appointmentTime).toBe('13:00');
        expect(res.appointment.status).toBe('Scheduled');
        expect(res.appointment.assessmentUrl).toBe('https://portal.nutri-shift.com/assess/APT-PORTAL-001');
      }
    });
  });
});
