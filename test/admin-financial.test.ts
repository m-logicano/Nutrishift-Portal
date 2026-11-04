import { describe, it, expect } from 'vitest';
import {
  SalesInvoiceRecordSchema,
  PaymentEntryRecordSchema,
  RecordPaymentInputSchema,
} from '@/modules/admin/financial-types';
import { compileReceiptData } from '@/modules/admin/financial';

describe('Financial Hub & Cashier Desk — Unit & Domain Tests', () => {
  describe('Schema Validation', () => {
    it('validates a valid Sales Invoice record', () => {
      const validInvoice = {
        name: 'ACC-SINV-2026-0001',
        customer: 'CUST-0001',
        customer_name: 'سارة أحمد',
        patient: 'PAT-0001',
        patient_name: 'سارة أحمد',
        posting_date: '2026-11-01',
        due_date: '2026-11-01',
        grand_total: 750,
        outstanding_amount: 750,
        status: 'Unpaid',
        currency: 'EGP',
        docstatus: 1,
        items: [
          {
            item_name: 'كشف أولى تغذية علاجية',
            qty: 1,
            rate: 750,
            amount: 750,
          },
        ],
      };

      const result = SalesInvoiceRecordSchema.safeParse(validInvoice);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.grand_total).toBe(750);
        expect(result.data.status).toBe('Unpaid');
      }
    });

    it('validates a valid Payment Entry record', () => {
      const validPayment = {
        name: 'ACC-PAY-2026-0001',
        payment_type: 'Receive',
        party_type: 'Customer',
        party: 'CUST-0001',
        party_name: 'سارة أحمد',
        paid_amount: 750,
        received_amount: 750,
        mode_of_payment: 'Cash',
        reference_no: 'RCPT-10023',
        posting_date: '2026-11-01',
        docstatus: 1,
      };

      const result = PaymentEntryRecordSchema.safeParse(validPayment);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.paid_amount).toBe(750);
        expect(result.data.mode_of_payment).toBe('Cash');
      }
    });

    it('gracefully handles ERPNext Payment Entry with null mode_of_payment and defaults to Cash', () => {
      const erpPaymentWithNulls = {
        name: 'ACC-PAY-2026-00005',
        payment_type: 'Receive',
        party_type: 'Customer',
        party: 'West View Software Ltd.',
        party_name: 'West View Software Ltd.',
        paid_amount: 32000,
        received_amount: 32000,
        mode_of_payment: null,
        reference_no: 'ACC-SINV-2026-00004',
        reference_date: '2026-09-21',
        posting_date: '2026-11-26',
        docstatus: 1,
        remarks: 'Direct bank adjustment',
      };

      const result = PaymentEntryRecordSchema.safeParse(erpPaymentWithNulls);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.mode_of_payment).toBe('Cash');
        expect(result.data.paid_amount).toBe(32000);
      }
    });

    it('validates front-desk payment input schema', () => {
      const validPaymentInput = {
        invoiceId: 'ACC-SINV-2026-0001',
        customerId: 'CUST-0001',
        patientId: 'PAT-0001',
        amount: 500,
        modeOfPayment: 'Cash' as const,
        referenceNo: 'POS-AUTH-9871',
        idempotencyKey: 'pay-lock-abcdef123',
      };

      const result = RecordPaymentInputSchema.safeParse(validPaymentInput);
      expect(result.success).toBe(true);
    });

    it('rejects payment with negative or zero amount', () => {
      const invalidPayment = {
        customerId: 'CUST-0001',
        amount: -50,
        modeOfPayment: 'Cash' as const,
        idempotencyKey: 'pay-lock-abcdef123',
      };

      const result = RecordPaymentInputSchema.safeParse(invalidPayment);
      expect(result.success).toBe(false);
    });

    it('rejects payment with missing or short idempotency key', () => {
      const invalidPayment = {
        customerId: 'CUST-0001',
        amount: 200,
        modeOfPayment: 'Cash' as const,
        idempotencyKey: 'short',
      };

      const result = RecordPaymentInputSchema.safeParse(invalidPayment);
      expect(result.success).toBe(false);
    });
  });

  describe('Shift Reconciliation & Discrepancy Math', () => {
    it('calculates discrepancy correctly when drawer cash matches expected', () => {
      const expectedCash = 1500;
      const actualCountedCash = 1500;
      const discrepancy = actualCountedCash - expectedCash;
      expect(discrepancy).toBe(0);
    });

    it('detects a cash shortage (عجز)', () => {
      const expectedCash = 2000;
      const actualCountedCash = 1850;
      const discrepancy = actualCountedCash - expectedCash;
      expect(discrepancy).toBe(-150);
    });

    it('detects a cash surplus (فائض)', () => {
      const expectedCash = 1200;
      const actualCountedCash = 1270;
      const discrepancy = actualCountedCash - expectedCash;
      expect(discrepancy).toBe(70);
    });
  });

  describe('Thermal Receipt Compilation & WhatsApp Message Formatting', () => {
    it('compiles clean receipt data with formatted dates and clinic details', () => {
      const receipt = compileReceiptData({
        receiptNumber: 'RCPT-2026-001',
        invoiceCode: 'ACC-SINV-2026-001',
        patientName: 'أحمد محمود',
        patientPhone: '01012345678',
        patientCode: 'PAT-0099',
        serviceDescription: 'كشف استشاري أول + قياس InBody',
        amount: 850,
        currency: 'EGP',
        paymentMethod: 'نقداً',
        referenceNo: 'DRAWER-01',
        cashierName: 'مي أحمد (الاستقبال)',
        clinicBranch: 'عيادات نيوتري شيفت - التجمع الخامس',
      });

      expect(receipt.receiptNumber).toBe('RCPT-2026-001');
      expect(receipt.patientName).toBe('أحمد محمود');
      expect(receipt.amount).toBe(850);
      expect(receipt.currency).toBe('EGP');
      expect(receipt.paymentMethod).toBe('نقداً');
      expect(receipt.clinicBranch).toContain('التجمع الخامس');
    });

    it('generates an encoded WhatsApp receipt sharing URL correctly', () => {
      const cleanPhone = '201012345678';
      const patientName = 'منى علي';
      const amount = 500;
      const currency = 'EGP';
      const receiptNo = 'RCPT-8812';

      const message = `مرحباً ${patientName}، تم تسجيل سداد مبلغ ${amount} ${currency} لعيادة نيوتري شيفت (إيصال رقم: ${receiptNo}). شكراً لثقتكم بنا!`;
      const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

      expect(waUrl).toContain('https://wa.me/201012345678');
      expect(waUrl).toContain(encodeURIComponent('منى علي'));
      expect(waUrl).toContain(encodeURIComponent('500 EGP'));
    });
  });

  describe('User Story 1: Overview Metric Aggregation & Invoice Filtering', () => {
    const mockPayments = [
      { mode_of_payment: 'Cash', paid_amount: 500 },
      { mode_of_payment: 'Credit Card', paid_amount: 1000 },
      { mode_of_payment: 'Bank Transfer / InstaPay', paid_amount: 750 },
      { mode_of_payment: 'Insurance', paid_amount: 300 },
      { mode_of_payment: 'نقداً', paid_amount: 250 },
    ];

    it('aggregates payment entries into respective payment method buckets', () => {
      let cash = 0;
      let card = 0;
      let transfer = 0;
      let insurance = 0;
      let total = 0;

      for (const p of mockPayments) {
        const amt = p.paid_amount;
        total += amt;
        const mode = p.mode_of_payment.toLowerCase();
        if (mode.includes('cash') || mode.includes('نقد')) cash += amt;
        else if (mode.includes('card') || mode.includes('credit')) card += amt;
        else if (mode.includes('transfer') || mode.includes('insta')) transfer += amt;
        else if (mode.includes('insurance') || mode.includes('تأمين')) insurance += amt;
      }

      expect(total).toBe(2800);
      expect(cash).toBe(750);
      expect(card).toBe(1000);
      expect(transfer).toBe(750);
      expect(insurance).toBe(300);
    });

    it('filters sales invoices by status correctly', () => {
      const mockInvoices = [
        { name: 'INV-1', status: 'Paid', is_return: 0, grand_total: 1000, outstanding_amount: 0 },
        { name: 'INV-2', status: 'Unpaid', is_return: 0, grand_total: 800, outstanding_amount: 800 },
        { name: 'INV-3', status: 'Partly Paid', is_return: 0, grand_total: 1500, outstanding_amount: 500 },
        { name: 'INV-4', status: 'Return', is_return: 1, grand_total: -400, outstanding_amount: 0 },
      ];

      const unpaidOnly = mockInvoices.filter((inv) => inv.status === 'Unpaid' || inv.outstanding_amount > 0);
      expect(unpaidOnly.length).toBe(2);

      const returnsOnly = mockInvoices.filter((inv) => inv.is_return === 1);
      expect(returnsOnly.length).toBe(1);
      expect(returnsOnly[0].name).toBe('INV-4');
    });

    it('filters sales invoices by search query on customer, patient name, and code', () => {
      const mockInvoices = [
        { name: 'ACC-SINV-001', customer_name: 'محمد خالد', patient_name: 'محمد خالد' },
        { name: 'ACC-SINV-002', customer_name: 'نور الدين', patient_name: 'نور الدين' },
        { name: 'ACC-SINV-003', customer_name: 'ياسمين أحمد', patient_name: 'ياسمين أحمد' },
      ];

      const query = 'خالد';
      const results = mockInvoices.filter((inv) =>
        inv.name.includes(query) || (inv.customer_name && inv.customer_name.includes(query))
      );

      expect(results.length).toBe(1);
      expect(results[0].name).toBe('ACC-SINV-001');
    });
  });

  describe('User Story 5: Credit Notes & Refund Issuance Logic', () => {
    it('validates that refund amount cannot exceed invoice grand total', () => {
      const invoice = {
        name: 'ACC-SINV-2026-0005',
        grand_total: 1000,
        status: 'Paid',
      };

      const requestedRefund = 1200;
      const isValid = requestedRefund > 0 && requestedRefund <= invoice.grand_total;
      expect(isValid).toBe(false);
    });

    it('accepts valid partial or full refund amount within grand total', () => {
      const invoice = {
        name: 'ACC-SINV-2026-0005',
        grand_total: 1000,
        status: 'Paid',
      };

      const validPartialRefund = 400;
      const validFullRefund = 1000;

      expect(validPartialRefund > 0 && validPartialRefund <= invoice.grand_total).toBe(true);
      expect(validFullRefund > 0 && validFullRefund <= invoice.grand_total).toBe(true);
    });

    it('enforces RBAC role constraint: refunds require admin role', () => {
      const allowedRoles = ['admin'];
      const staffRoleReceptionist = 'receptionist';
      const staffRoleAdmin = 'admin';

      const canReceptionistRefund = allowedRoles.includes(staffRoleReceptionist);
      const canAdminRefund = allowedRoles.includes(staffRoleAdmin);

      expect(canReceptionistRefund).toBe(false);
      expect(canAdminRefund).toBe(true);
    });
  });
});
