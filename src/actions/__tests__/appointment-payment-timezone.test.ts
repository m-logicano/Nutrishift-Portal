import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  acquireIdempotencyLock: vi.fn(),
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  getPatientProfile: vi.fn(),
  getPatientInvoices: vi.fn(),
  getActiveCompanyProfile: vi.fn(),
  resolveIncomeAccount: vi.fn(),
  resolvePaymentAccount: vi.fn(),
  logAudit: vi.fn(),
  getDoctorCustomizationsFromCache: vi.fn(),
  getClinicDefaults: vi.fn(),
  compileReceiptData: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));
vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: mocks.acquireIdempotencyLock,
}));
vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    post: mocks.erpPost,
    put: mocks.erpPut,
  },
}));
vi.mock('@/lib/erpnext/services', () => ({
  syncMemberWithERPNext: vi.fn(),
  getPatientProfile: mocks.getPatientProfile,
  getPatientInvoices: mocks.getPatientInvoices,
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
}));
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
  updateClinicDefaults: vi.fn(),
}));
vi.mock('@/modules/admin/appointment-desk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/admin/appointment-desk')>();
  return {
    DeskAppointmentDocSchema: actual.DeskAppointmentDocSchema,
    updateAppointmentStatus: vi.fn(),
    getAppointmentsList: vi.fn(),
  };
});
vi.mock('@/modules/admin/document-vault', () => ({
  uploadVaultDocument: vi.fn(),
  approveVaultDocument: vi.fn(),
}));
vi.mock('@/modules/admin/patient-directory', () => ({
  searchPatients: vi.fn(),
  searchFamilyAccounts: vi.fn(),
}));
vi.mock('@/modules/admin/subscription-override', () => ({
  overridePatientTier: vi.fn(),
}));
vi.mock('@/modules/appointments/application/book-appointment.action', () => ({
  bookAppointment: vi.fn(),
}));
vi.mock('@/modules/appointments/application/cancel-appointment.action', () => ({
  cancelAppointment: vi.fn(),
}));
vi.mock('@/modules/appointments/application/reschedule-appointment.action', () => ({
  rescheduleAppointment: vi.fn(),
}));

import {
  collectAppointmentPaymentAction,
  recordClinicPaymentAction,
  getPatientQuickCardDataAction,
} from '@/actions/admin';

describe('Admin Payment Actions — Cairo Post-Midnight Timezone & Non-Stale Reads (US1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // 2026-11-11 22:05 UTC === 2026-11-12 00:05 Africa/Cairo
    vi.setSystemTime(new Date('2026-11-11T22:05:00.000Z'));

    mocks.requireStaff.mockResolvedValue({
      email: 'desk@nutrishift.eg',
      name: 'Reception',
      staffRole: 'receptionist',
    });
    mocks.acquireIdempotencyLock.mockResolvedValue(true);
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-001',
      patient_name: 'Nour',
      customer: 'CUST-001',
    });
    mocks.getActiveCompanyProfile.mockResolvedValue({
      companyName: 'Nutrishift',
      abbr: 'NS',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NS',
    });
    mocks.resolveIncomeAccount.mockReturnValue('4115 - Consultation - NS');
    mocks.resolvePaymentAccount.mockReturnValue('1110 - Cash - NS');
    mocks.erpPut.mockResolvedValue({});
    mocks.logAudit.mockResolvedValue(undefined);
    mocks.compileReceiptData.mockReturnValue({ receiptNumber: 'PE-001' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('collectAppointmentPaymentAction reads with revalidate: 0 and posts Cairo dates after midnight', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'APT-001',
      patient: 'PAT-001',
      custom_fee_gross: 50,
      custom_discount_amount: 0,
      custom_net_amount: 50,
      paid_amount: 0,
      billing_item: 'CONSULT-FIRST',
      ref_sales_invoice: null,
    });
    mocks.erpPost
      .mockResolvedValueOnce({ name: 'ACC-SINV-001' })
      .mockResolvedValueOnce({ name: 'ACC-PAY-001' });

    const res = await collectAppointmentPaymentAction({
      appointmentId: 'APT-001',
      patientId: 'PAT-001',
      amount: 50,
      paymentMode: 'Cash',
    });

    expect(res.success).toBe(true);
    expect(mocks.erpGet).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-001',
      expect.anything(),
      { revalidate: 0 }
    );

    const salesInvoicePayload = mocks.erpPost.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(salesInvoicePayload.posting_date).toBe('2026-11-12');
    expect(salesInvoicePayload.due_date).toBe('2026-11-12');

    const paymentEntryPayload = mocks.erpPost.mock.calls[1]?.[2] as Record<string, unknown>;
    expect(paymentEntryPayload.reference_date).toBe('2026-11-12');
  });

  it('recordClinicPaymentAction posts Cairo reference_date after midnight', async () => {
    mocks.erpPost.mockResolvedValueOnce({ name: 'ACC-PAY-002' });

    const res = await recordClinicPaymentAction({
      customerId: 'CUST-001',
      patientId: 'PAT-001',
      patientName: 'Nour',
      amount: 150,
      modeOfPayment: 'Cash',
      idempotencyKey: 'desk-12345',
    });

    expect(res.success).toBe(true);
    const paymentPayload = mocks.erpPost.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(paymentPayload.reference_date).toBe('2026-11-12');
  });

  it('getPatientQuickCardDataAction reads Patient Appointment with revalidate: 0', async () => {
    mocks.getPatientInvoices.mockResolvedValueOnce([]);
    mocks.getDoctorCustomizationsFromCache.mockResolvedValueOnce({});
    mocks.getClinicDefaults.mockResolvedValueOnce(null);
    mocks.erpGet.mockResolvedValueOnce({
      name: 'APT-001',
      patient: 'PAT-001',
      appointment_date: '2026-11-12',
      appointment_time: '12:00:00',
      status: 'Scheduled',
      paid_amount: 0,
      custom_fee_gross: 50,
      custom_net_amount: 50,
    });

    const res = await getPatientQuickCardDataAction({
      patientId: 'PAT-001',
      appointmentId: 'APT-001',
    });

    expect(res.success).toBe(true);
    expect(mocks.erpGet).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-001',
      expect.anything(),
      { revalidate: 0 }
    );
  });
});
