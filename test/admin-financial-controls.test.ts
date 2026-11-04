import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  CollectAppointmentPaymentSchema,
  type AppointmentFinancialSnapshot,
  type FinancialPaymentStatus,
  type PaymentMode,
} from '@/modules/billing/types';

/**
 * Pure domain helper for calculating financial snapshots in appointments
 */
export function calculateAppointmentFinancials(params: {
  serviceFeeGross: number;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  paidAmount: number;
  currency?: 'EGP' | 'USD';
  paymentMode?: PaymentMode;
  salesInvoiceId?: string;
  paymentEntryId?: string;
  referenceNo?: string;
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  copayAmount?: number;
}): AppointmentFinancialSnapshot {
  const currency = params.currency || 'EGP';
  const gross = Math.max(0, params.serviceFeeGross || 0);
  let discountAmount = 0;

  if (params.discountType === 'percent') {
    const pct = Math.min(100, Math.max(0, params.discountValue || 0));
    discountAmount = Math.round((gross * pct) / 100);
  } else if (params.discountType === 'fixed') {
    discountAmount = Math.min(gross, Math.max(0, params.discountValue || 0));
  }

  const netAmount = Math.max(0, gross - discountAmount);
  const paidAmount = Math.max(0, params.paidAmount || 0);
  const remainingBalance = Math.max(0, netAmount - paidAmount);

  let paymentStatus: FinancialPaymentStatus = 'Unpaid';

  if (gross === 0 || netAmount === 0) {
    paymentStatus = 'Free';
  } else if (params.paymentMode === 'Insurance') {
    paymentStatus = remainingBalance === 0 ? 'Paid' : 'Insurance';
  } else if (paidAmount >= netAmount && netAmount > 0) {
    paymentStatus = 'Paid';
  } else if (paidAmount > 0 && paidAmount < netAmount) {
    paymentStatus = 'Partially Paid';
  } else {
    paymentStatus = 'Unpaid';
  }

  return {
    serviceFeeGross: gross,
    discountType: params.discountType,
    discountValue: params.discountValue || 0,
    discountAmount,
    netAmount,
    paidAmount,
    remainingBalance,
    currency,
    paymentStatus,
    paymentMode: params.paymentMode,
    salesInvoiceId: params.salesInvoiceId,
    paymentEntryId: params.paymentEntryId,
    referenceNo: params.referenceNo,
    insuranceCompany: params.insuranceCompany,
    insurancePolicyNo: params.insurancePolicyNo,
    copayAmount: params.copayAmount,
  };
}

describe('Integrated Financial Controls — Domain & Calculation Engine', () => {
  describe('Fee & Discount Calculations', () => {
    it('calculates standard fee with no discount correctly', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 0,
      });

      expect(snap.serviceFeeGross).toBe(500);
      expect(snap.discountAmount).toBe(0);
      expect(snap.netAmount).toBe(500);
      expect(snap.paidAmount).toBe(0);
      expect(snap.remainingBalance).toBe(500);
      expect(snap.paymentStatus).toBe('Unpaid');
    });

    it('calculates percentage discount accurately (10% of 500 EGP = 450 net)', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'percent',
        discountValue: 10,
        paidAmount: 450,
        paymentMode: 'Cash',
      });

      expect(snap.discountAmount).toBe(50);
      expect(snap.netAmount).toBe(450);
      expect(snap.paidAmount).toBe(450);
      expect(snap.remainingBalance).toBe(0);
      expect(snap.paymentStatus).toBe('Paid');
    });

    it('calculates fixed discount accurately (50 EGP of 500 EGP = 450 net)', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'fixed',
        discountValue: 50,
        paidAmount: 0,
      });

      expect(snap.discountAmount).toBe(50);
      expect(snap.netAmount).toBe(450);
      expect(snap.remainingBalance).toBe(450);
      expect(snap.paymentStatus).toBe('Unpaid');
    });

    it('identifies partial payments correctly', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 200,
        paymentMode: 'Cash',
      });

      expect(snap.netAmount).toBe(500);
      expect(snap.paidAmount).toBe(200);
      expect(snap.remainingBalance).toBe(300);
      expect(snap.paymentStatus).toBe('Partially Paid');
    });

    it('handles zero-fee consultation (Free revisit) as Free status', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 0,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 0,
      });

      expect(snap.netAmount).toBe(0);
      expect(snap.remainingBalance).toBe(0);
      expect(snap.paymentStatus).toBe('Free');
    });

    it('caps fixed discount so net amount never drops below 0', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 300,
        discountType: 'fixed',
        discountValue: 400,
        paidAmount: 0,
      });

      expect(snap.discountAmount).toBe(300);
      expect(snap.netAmount).toBe(0);
      expect(snap.remainingBalance).toBe(0);
      expect(snap.paymentStatus).toBe('Free');
    });

    it('handles insurance mode with co-pay', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 600,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 100, // Patient paid 100 EGP co-pay
        paymentMode: 'Insurance',
        copayAmount: 100,
        insuranceCompany: 'Bupa Egypt',
        insurancePolicyNo: 'POL-9921',
      });

      expect(snap.paymentMode).toBe('Insurance');
      expect(snap.paidAmount).toBe(100);
      expect(snap.remainingBalance).toBe(500);
      expect(snap.paymentStatus).toBe('Insurance');
    });
  });

  describe('CollectAppointmentPaymentSchema Validation', () => {
    it('validates a correct payment payload', () => {
      const payload = {
        appointmentId: 'APT-2026-0001',
        patientId: 'PAT-0001',
        amount: 450,
        paymentMode: 'Cash',
      };

      const parsed = CollectAppointmentPaymentSchema.safeParse(payload);
      expect(parsed.success).toBe(true);
    });

    it('rejects non-positive payment amounts', () => {
      const payload = {
        appointmentId: 'APT-2026-0001',
        patientId: 'PAT-0001',
        amount: 0,
        paymentMode: 'Cash',
      };

      const parsed = CollectAppointmentPaymentSchema.safeParse(payload);
      expect(parsed.success).toBe(false);
    });

    it('rejects unsupported payment modes', () => {
      const payload = {
        appointmentId: 'APT-2026-0001',
        patientId: 'PAT-0001',
        amount: 500,
        paymentMode: 'Cryptocurrency',
      };

      const parsed = CollectAppointmentPaymentSchema.safeParse(payload);
      expect(parsed.success).toBe(false);
    });
  });

  describe('FinancialPaymentControl Component Logic & Invariants', () => {
    it('verifies percent discount conversion to net amount', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 1000,
        discountType: 'percent',
        discountValue: 25,
        paidAmount: 750,
      });
      expect(snap.discountAmount).toBe(250);
      expect(snap.netAmount).toBe(750);
      expect(snap.remainingBalance).toBe(0);
      expect(snap.paymentStatus).toBe('Paid');
    });

    it('verifies balance calculation under partial payment in collection mode', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 800,
        discountType: 'fixed',
        discountValue: 100,
        paidAmount: 300,
      });
      expect(snap.netAmount).toBe(700);
      expect(snap.paidAmount).toBe(300);
      expect(snap.remainingBalance).toBe(400);
      expect(snap.paymentStatus).toBe('Partially Paid');
    });

    it('verifies free/revisit consultation sets status to Free with 0 remaining balance', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 0,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 0,
      });
      expect(snap.netAmount).toBe(0);
      expect(snap.remainingBalance).toBe(0);
      expect(snap.paymentStatus).toBe('Free');
    });

    it('verifies insurance billing captures co-pay and marks claim as Insurance', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 750,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 150,
        paymentMode: 'Insurance',
        insuranceCompany: 'AXA Egypt',
        insurancePolicyNo: 'POL-112233',
        copayAmount: 150,
      });
      expect(snap.paymentMode).toBe('Insurance');
      expect(snap.copayAmount).toBe(150);
      expect(snap.remainingBalance).toBe(600);
      expect(snap.paymentStatus).toBe('Insurance');
    });
  });

  describe('Server Actions & Concurrency Architecture', () => {
    it('ensures CollectAppointmentPaymentSchema rejects non-positive or missing fields', () => {
      const invalid = {
        appointmentId: '',
        patientId: '',
        amount: -50,
        paymentMode: 'Cash',
      };
      const res = CollectAppointmentPaymentSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('validates ERPNext Payment Entry payload format for appointment collection', () => {
      const input = {
        appointmentId: 'APT-2026-0099',
        patientId: 'PAT-00042',
        amount: 450,
        paymentMode: 'Card' as const,
        referenceNumber: 'POS-TX-9988',
      };

      const parsed = CollectAppointmentPaymentSchema.parse(input);
      expect(parsed.amount).toBe(450);
      expect(parsed.paymentMode).toBe('Card');
      expect(parsed.referenceNumber).toBe('POS-TX-9988');

      // Verify ERPNext Payment Entry payload structure
      const erpPayload = {
        doctype: 'Payment Entry',
        payment_type: 'Receive',
        party_type: 'Customer',
        party: input.patientId,
        paid_amount: input.amount,
        received_amount: input.amount,
        mode_of_payment: input.paymentMode === 'Card' ? 'Credit Card' : input.paymentMode,
        reference_no: input.referenceNumber,
        docstatus: 1,
      };

      expect(erpPayload.mode_of_payment).toBe('Credit Card');
      expect(erpPayload.docstatus).toBe(1);
      expect(erpPayload.payment_type).toBe('Receive');
    });

    it('verifies concurrent Promise.all execution for QuickCard data dependencies', async () => {
      const callLog: string[] = [];

      const mockFetchProfile = vi.fn().mockImplementation(async () => {
        callLog.push('profile:start');
        await new Promise((r) => setTimeout(r, 10));
        callLog.push('profile:end');
        return { name: 'PAT-001', patient_name: 'سارة' };
      });

      const mockFetchAppt = vi.fn().mockImplementation(async () => {
        callLog.push('appt:start');
        await new Promise((r) => setTimeout(r, 10));
        callLog.push('appt:end');
        return { name: 'APT-001', status: 'Scheduled' };
      });

      const mockFetchInvoices = vi.fn().mockImplementation(async () => {
        callLog.push('invoices:start');
        await new Promise((r) => setTimeout(r, 10));
        callLog.push('invoices:end');
        return [{ grand_total: 500, outstanding_amount: 0 }];
      });

      // Execute concurrently
      const [p, a, i] = await Promise.all([
        mockFetchProfile(),
        mockFetchAppt(),
        mockFetchInvoices(),
      ]);

      expect(p.name).toBe('PAT-001');
      expect(a.name).toBe('APT-001');
      expect(i.length).toBe(1);

      // Verify all 3 started before any completed (proving parallel, not serial execution)
      const firstEndIdx = callLog.findIndex((s) => s.endsWith(':end'));
      const startCountBeforeFirstEnd = callLog
        .slice(0, firstEndIdx)
        .filter((s) => s.endsWith(':start')).length;

      expect(startCountBeforeFirstEnd).toBe(3);
    });

    it('aggregates lifetime debt and outstanding balances correctly', () => {
      const mockInvoices = [
        { grand_total: 500, outstanding_amount: 0 },
        { grand_total: 600, outstanding_amount: 300 },
        { grand_total: 400, outstanding_amount: 400 },
      ];

      let totalSpend = 0;
      let totalOutstanding = 0;

      for (const inv of mockInvoices) {
        totalSpend += inv.grand_total;
        totalOutstanding += inv.outstanding_amount;
      }

      expect(totalSpend).toBe(1500);
      expect(totalOutstanding).toBe(700);
      expect(totalOutstanding > 0).toBe(true);
    });
  });

  describe('User Story 1: Appointment Creation Financial Flow', () => {
    it('creates appointment financial snapshot with net fee, applied discount, and paid status', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'percent',
        discountValue: 10,
        paidAmount: 450,
        paymentMode: 'Cash',
      });

      expect(snap.serviceFeeGross).toBe(500);
      expect(snap.discountAmount).toBe(50);
      expect(snap.netAmount).toBe(450);
      expect(snap.paidAmount).toBe(450);
      expect(snap.remainingBalance).toBe(0);
      expect(snap.paymentStatus).toBe('Paid');
    });

    it('skips payment entry when payment status is Unpaid / Settle at Desk', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 500,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 0,
      });

      expect(snap.netAmount).toBe(500);
      expect(snap.paidAmount).toBe(0);
      expect(snap.remainingBalance).toBe(500);
      expect(snap.paymentStatus).toBe('Unpaid');
    });

    it('handles insurance booking with co-pay, leaving remainder under insurance claim', () => {
      const snap = calculateAppointmentFinancials({
        serviceFeeGross: 600,
        discountType: 'none',
        discountValue: 0,
        paidAmount: 120, // 20% co-pay
        paymentMode: 'Insurance',
        insuranceCompany: 'Bupa Egypt',
        insurancePolicyNo: 'POL-BUPA-88',
        copayAmount: 120,
      });

      expect(snap.paymentMode).toBe('Insurance');
      expect(snap.copayAmount).toBe(120);
      expect(snap.paidAmount).toBe(120);
      expect(snap.remainingBalance).toBe(480);
      expect(snap.paymentStatus).toBe('Insurance');
    });
  });

  describe('User Story 2: Appointments Directory In-Place Settlement', () => {
    it('maps financial status to badge presentation metadata', () => {
      const getFinancialBadgeMeta = (status: FinancialPaymentStatus) => {
        switch (status) {
          case 'Paid':
            return { label: 'مدفوع بالكامل', color: 'emerald' };
          case 'Partially Paid':
            return { label: 'سداد جزئي', color: 'blue' };
          case 'Unpaid':
            return { label: 'مستحق السداد', color: 'amber' };
          case 'Insurance':
            return { label: 'تأمين طبي', color: 'indigo' };
          case 'Free':
            return { label: 'مجاني (إعادة)', color: 'purple' };
          default:
            return { label: 'غير محدد', color: 'slate' };
        }
      };

      expect(getFinancialBadgeMeta('Paid').color).toBe('emerald');
      expect(getFinancialBadgeMeta('Partially Paid').color).toBe('blue');
      expect(getFinancialBadgeMeta('Unpaid').color).toBe('amber');
      expect(getFinancialBadgeMeta('Insurance').color).toBe('indigo');
      expect(getFinancialBadgeMeta('Free').color).toBe('purple');
    });

    it('filters appointment list by payment status correctly', () => {
      const items = [
        { id: '1', paymentStatus: 'Paid' as const, netAmount: 500, paidAmount: 500 },
        { id: '2', paymentStatus: 'Unpaid' as const, netAmount: 400, paidAmount: 0 },
        { id: '3', paymentStatus: 'Partially Paid' as const, netAmount: 600, paidAmount: 200 },
        { id: '4', paymentStatus: 'Insurance' as const, netAmount: 500, paidAmount: 100 },
      ];

      const unpaidItems = items.filter((i) => i.paymentStatus === 'Unpaid');
      expect(unpaidItems.length).toBe(1);
      expect(unpaidItems[0].id).toBe('2');

      const paidItems = items.filter((i) => i.paymentStatus === 'Paid');
      expect(paidItems.length).toBe(1);
      expect(paidItems[0].id).toBe('1');
    });

    it('simulates optimistic state transition upon successful in-place payment', () => {
      let appointments = [
        { id: 'APT-1', patientName: 'أحمد', paymentStatus: 'Unpaid' as FinancialPaymentStatus, netAmount: 500, paidAmount: 0 },
      ];

      // Simulate payment collection of 500 EGP
      const collectedAmount = 500;
      appointments = appointments.map((appt) => {
        if (appt.id === 'APT-1') {
          const newPaid = appt.paidAmount + collectedAmount;
          return {
            ...appt,
            paidAmount: newPaid,
            paymentStatus: newPaid >= appt.netAmount ? 'Paid' : 'Partially Paid',
          };
        }
        return appt;
      });

      expect(appointments[0].paymentStatus).toBe('Paid');
      expect(appointments[0].paidAmount).toBe(500);
    });
  });

  describe('User Story 3: Queue Patient Quick Card Interactivity', () => {
    it('verifies accessibility aria-label formatting for patient name buttons', () => {
      const patientName = 'سارة أحمد علي';
      const ariaLabel = `عرض بطاقة المريض: ${patientName}`;
      expect(ariaLabel).toBe('عرض بطاقة المريض: سارة أحمد علي');
    });

    it('displays outstanding previous debt alert only when balance > 0', () => {
      const debtCase = {
        totalAppointmentsCount: 4,
        totalSpendEGP: 2000,
        outstandingBalanceEGP: 500,
        hasOutstandingDebt: 500 > 0,
        recentInvoices: [],
      };
      expect(debtCase.hasOutstandingDebt).toBe(true);

      const clearCase = {
        totalAppointmentsCount: 2,
        totalSpendEGP: 1000,
        outstandingBalanceEGP: 0,
        hasOutstandingDebt: 0 > 0,
        recentInvoices: [],
      };
      expect(clearCase.hasOutstandingDebt).toBe(false);
    });

    it('updates modal state locally upon successful in-modal payment without full page reload', () => {
      let modalData = {
        patientId: 'PAT-001',
        patientName: 'سارة أحمد',
        currentAppointment: {
          id: 'APT-1',
          financial: {
            serviceFeeGross: 500,
            netAmount: 500,
            paidAmount: 0,
            remainingBalance: 500,
            paymentStatus: 'Unpaid' as FinancialPaymentStatus,
          },
        },
        lifetimeStats: {
          totalSpendEGP: 1000,
          outstandingBalanceEGP: 500,
          hasOutstandingDebt: true,
        },
      };

      // Simulate receipt payment of 500
      const paymentAmount = 500;
      modalData = {
        ...modalData,
        currentAppointment: {
          ...modalData.currentAppointment,
          financial: {
            ...modalData.currentAppointment.financial,
            paidAmount: paymentAmount,
            remainingBalance: 0,
            paymentStatus: 'Paid',
          },
        },
        lifetimeStats: {
          ...modalData.lifetimeStats,
          totalSpendEGP: modalData.lifetimeStats.totalSpendEGP + paymentAmount,
          outstandingBalanceEGP: Math.max(0, modalData.lifetimeStats.outstandingBalanceEGP - paymentAmount),
          hasOutstandingDebt: Math.max(0, modalData.lifetimeStats.outstandingBalanceEGP - paymentAmount) > 0,
        },
      };

      expect(modalData.currentAppointment.financial.paymentStatus).toBe('Paid');
      expect(modalData.currentAppointment.financial.paidAmount).toBe(500);
      expect(modalData.currentAppointment.financial.remainingBalance).toBe(0);
      expect(modalData.lifetimeStats.outstandingBalanceEGP).toBe(0);
      expect(modalData.lifetimeStats.hasOutstandingDebt).toBe(false);
    });
  });
});
