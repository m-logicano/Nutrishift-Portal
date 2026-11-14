import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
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
  getDoctorCustomizationsFromCache: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: vi.fn(),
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
  bookAppointment: mocks.bookAppointment,
}));
vi.mock('@/modules/appointments/application/cancel-appointment.action', () => ({
  cancelAppointment: vi.fn(),
}));
vi.mock('@/modules/appointments/application/reschedule-appointment.action', () => ({
  rescheduleAppointment: vi.fn(),
}));

import { receptionBookAppointmentAction } from '@/actions/admin';

describe('receptionBookAppointmentAction — Fail-Loud Payment Reconciliation (US2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requireStaff.mockResolvedValue({
      email: 'desk@nutrishift.eg',
      name: 'Reception',
      staffRole: 'receptionist',
    });
    mocks.bookAppointment.mockResolvedValue({
      appointmentId: 'APT-059',
      patientId: 'PAT-001',
      bookingSequenceNumber: 4,
      serviceName: 'Follow-up Nutrition',
      scheduledStartTime: '14:00',
      priceSnapshot: { applied_amount: 50, currency: 'EGP' },
      assessmentUrl: 'https://portal.nutri-shift.com/assess/1',
      assessmentDispatchStatus: 'sent',
    });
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
    mocks.logAudit.mockResolvedValue(undefined);
    mocks.erpPut.mockResolvedValue({});
  });

  it('reconciles Cash immediate payment failure to paidAmount=0, Unpaid snapshot, paymentWarning, and expires cache tag', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'APT-059',
      patient: 'PAT-001',
      billing_item: 'SVC-FOLLOWUP',
      custom_fee_gross: 50,
      custom_discount_amount: 0,
      custom_net_amount: 50,
      paid_amount: 0,
    });
    mocks.erpPost.mockRejectedValueOnce(
      new Error('ERPNext API Error [417]: Due Date cannot be before Posting Date')
    );

    const res = await receptionBookAppointmentAction({
      patientId: 'PAT-001',
      patientName: 'Nour',
      patientEmail: 'nour@example.com',
      practitionerId: 'DOC-1',
      catalogItemId: 'SVC-FOLLOWUP',
      appointmentDate: '2026-11-12',
      slotStartTime: '14:00',
      financialSnapshot: {
        serviceFeeGross: 50,
        discountType: 'none',
        discountValue: 0,
        discountAmount: 0,
        netAmount: 50,
        paidAmount: 50,
        remainingBalance: 0,
        currency: 'EGP',
        paymentStatus: 'Paid',
        paymentMode: 'Cash',
      },
    });

    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.paidAmount).toBe(0);
    expect(res.paymentWarning).toBe(
      'ERPNext API Error [417]: Due Date cannot be before Posting Date'
    );
    expect(res.financialSnapshot?.paymentStatus).toBe('Unpaid');
    expect(res.financialSnapshot?.paidAmount).toBe(0);
    expect(res.financialSnapshot?.remainingBalance).toBe(50);
    expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-appointment', { expire: 0 });
  });

  it('reconciles outer ERPNext PUT catch while preserving Unpaid, Insurance, and Free statuses truthfully', async () => {
    mocks.erpPut.mockRejectedValueOnce(new Error('ERPNext 503 Gateway Timeout'));

    const insuranceRes = await receptionBookAppointmentAction({
      patientId: 'PAT-001',
      patientName: 'Nour',
      patientEmail: 'nour@example.com',
      practitionerId: 'DOC-1',
      catalogItemId: 'SVC-FOLLOWUP',
      appointmentDate: '2026-11-12',
      slotStartTime: '14:00',
      financialSnapshot: {
        serviceFeeGross: 200,
        discountType: 'none',
        discountValue: 0,
        discountAmount: 0,
        netAmount: 200,
        paidAmount: 50,
        remainingBalance: 150,
        currency: 'EGP',
        paymentStatus: 'Insurance',
        paymentMode: 'Insurance',
        insuranceCompany: 'GlobeMed',
        copayAmount: 50,
      },
    });

    expect(insuranceRes.success).toBe(true);
    if (insuranceRes.success) {
      expect(insuranceRes.paidAmount).toBe(0);
      expect(insuranceRes.financialSnapshot?.paymentStatus).toBe('Insurance');
      expect(insuranceRes.financialSnapshot?.paidAmount).toBe(0);
      expect(insuranceRes.paymentWarning).toContain('ERPNext 503 Gateway Timeout');
    }

    mocks.erpPut.mockRejectedValueOnce(new Error('ERPNext write error'));
    const freeRes = await receptionBookAppointmentAction({
      patientId: 'PAT-001',
      patientName: 'Nour',
      patientEmail: 'nour@example.com',
      practitionerId: 'DOC-1',
      catalogItemId: 'SVC-FREE',
      appointmentDate: '2026-11-12',
      slotStartTime: '14:30',
      financialSnapshot: {
        serviceFeeGross: 0,
        discountType: 'none',
        discountValue: 0,
        discountAmount: 0,
        netAmount: 0,
        paidAmount: 0,
        remainingBalance: 0,
        currency: 'EGP',
        paymentStatus: 'Free',
      },
    });

    expect(freeRes.success).toBe(true);
    if (freeRes.success) {
      expect(freeRes.paidAmount).toBe(0);
      expect(freeRes.financialSnapshot?.paymentStatus).toBe('Free');
      expect(freeRes.paymentWarning).toContain('ERPNext write error');
    }
  });

  it('merges collected receipt into returned snapshot when payment succeeds', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'APT-059',
      patient: 'PAT-001',
      billing_item: 'SVC-FOLLOWUP',
      custom_fee_gross: 50,
      custom_discount_amount: 0,
      custom_net_amount: 50,
      paid_amount: 0,
    });
    mocks.erpPost
      .mockResolvedValueOnce({ name: 'ACC-SINV-059' })
      .mockResolvedValueOnce({ name: 'ACC-PAY-059' });

    const res = await receptionBookAppointmentAction({
      patientId: 'PAT-001',
      patientName: 'Nour',
      patientEmail: 'nour@example.com',
      practitionerId: 'DOC-1',
      catalogItemId: 'SVC-FOLLOWUP',
      appointmentDate: '2026-11-12',
      slotStartTime: '14:00',
      financialSnapshot: {
        serviceFeeGross: 50,
        discountType: 'none',
        discountValue: 0,
        discountAmount: 0,
        netAmount: 50,
        paidAmount: 50,
        remainingBalance: 0,
        currency: 'EGP',
        paymentStatus: 'Paid',
        paymentMode: 'Cash',
      },
    });

    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.paidAmount).toBe(50);
    expect(res.paymentWarning).toBeUndefined();
    expect(res.financialSnapshot?.paymentStatus).toBe('Paid');
    expect(res.financialSnapshot?.salesInvoiceId).toBe('ACC-SINV-059');
    expect(res.financialSnapshot?.paymentEntryId).toBe('ACC-PAY-059');
    expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-appointment', { expire: 0 });
  });
});
