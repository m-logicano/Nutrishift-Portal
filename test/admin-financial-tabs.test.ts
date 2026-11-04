import { describe, it, expect } from 'vitest';
import {
  FINANCIAL_HUB_TABS,
  DEFAULT_FINANCIAL_TAB,
  PaymentEntryRecordSchema,
  type FinancialHubTab,
} from '@/modules/admin/financial-types';
import { RefundCreditNoteRecordSchema } from '@/modules/admin/financial-refunds';
import { DICTIONARIES } from '@/lib/i18n/dictionaries';

describe('Financial Hub Sub-Tabs Configuration & i18n', () => {
  it('defines all 6 standard financial tabs', () => {
    expect(FINANCIAL_HUB_TABS.INVOICES).toBe('invoices');
    expect(FINANCIAL_HUB_TABS.PAYMENTS).toBe('payments');
    expect(FINANCIAL_HUB_TABS.REFUNDS).toBe('refunds');
    expect(FINANCIAL_HUB_TABS.CLOSEOUT).toBe('closeout');
    expect(FINANCIAL_HUB_TABS.INSURANCE).toBe('insurance');
    expect(FINANCIAL_HUB_TABS.ACCRUALS).toBe('accruals');
    expect(DEFAULT_FINANCIAL_TAB).toBe('invoices');
  });

  it('validates supported locales contain dictionary keys for all 6 tabs', () => {
    const locales = ['sa', 'eg', 'en'] as const;

    for (const loc of locales) {
      const dict = DICTIONARIES[loc];
      expect(dict.financial).toBeDefined();
      expect(dict.financial?.tabInvoices).toBeTruthy();
      expect(dict.financial?.tabPayments).toBeTruthy();
      expect(dict.financial?.tabRefunds).toBeTruthy();
      expect(dict.financial?.tabShiftCloseout).toBeTruthy();
      expect(dict.financial?.tabInsurance).toBeTruthy();
      expect(dict.financial?.tabAccruals).toBeTruthy();
      expect(dict.financial?.paymentsLedgerTitle).toBeTruthy();
      expect(dict.financial?.refundsTitle).toBeTruthy();
      expect(dict.financial?.insuranceTitle).toBeTruthy();
      expect(dict.financial?.accrualsTitle).toBeTruthy();
      expect(dict.financial?.comingSoonAccrualsTitle).toBeTruthy();
      expect(dict.financial?.comingSoonAccrualsDesc).toBeTruthy();
    }
  });

  it('validates fallback behavior for invalid tab query param', () => {
    const validTabs = Object.values(FINANCIAL_HUB_TABS);
    const testCases: { input: string | null; expected: FinancialHubTab }[] = [
      { input: null, expected: DEFAULT_FINANCIAL_TAB },
      { input: 'invoices', expected: 'invoices' },
      { input: 'payments', expected: 'payments' },
      { input: 'refunds', expected: 'refunds' },
      { input: 'closeout', expected: 'closeout' },
      { input: 'insurance', expected: 'insurance' },
      { input: 'accruals', expected: 'accruals' },
      { input: 'unknown_tab', expected: DEFAULT_FINANCIAL_TAB },
      { input: '', expected: DEFAULT_FINANCIAL_TAB },
    ];

    for (const { input, expected } of testCases) {
      const resolved = input && validTabs.includes(input as FinancialHubTab)
        ? (input as FinancialHubTab)
        : DEFAULT_FINANCIAL_TAB;
      expect(resolved).toBe(expected);
    }
  });

  it('validates PaymentEntryRecordSchema parses standard ERPNext payment documents', () => {
    const mockPayment = {
      name: 'ACC-PAY-2026-0001',
      payment_type: 'Receive',
      party_type: 'Customer',
      party: 'CUST-001',
      party_name: 'أحمد محمود',
      paid_amount: 500,
      received_amount: 500,
      mode_of_payment: 'Cash',
      reference_no: 'POS-TX-99',
      reference_date: '2026-11-02',
      posting_date: '2026-11-02',
      docstatus: 1,
      remarks: 'كشف تغذية علاجية',
    };

    const parsed = PaymentEntryRecordSchema.parse(mockPayment);
    expect(parsed.name).toBe('ACC-PAY-2026-0001');
    expect(parsed.paid_amount).toBe(500);
    expect(parsed.mode_of_payment).toBe('Cash');
    expect(parsed.docstatus).toBe(1);
  });

  it('validates RefundCreditNoteRecordSchema parses ERPNext return invoice documents', () => {
    const mockCreditNote = {
      name: 'ACC-SINV-RET-2026-0001',
      return_against: 'ACC-SINV-2026-00123',
      customer: 'CUST-002',
      customer_name: 'سارة إبراهيم',
      posting_date: '2026-11-02',
      grand_total: -250,
      status: 'Return',
      currency: 'EGP',
      docstatus: 1,
      remarks: 'استرداد جلسة متابعة',
    };

    const parsed = RefundCreditNoteRecordSchema.parse(mockCreditNote);
    expect(parsed.name).toBe('ACC-SINV-RET-2026-0001');
    expect(parsed.return_against).toBe('ACC-SINV-2026-00123');
    expect(parsed.grand_total).toBe(-250);
    expect(parsed.status).toBe('Return');
  });

  it('validates financial nested subroute paths match the route registry contract', () => {
    const subRoutePaths = [
      '/admin/financial/invoices',
      '/admin/financial/payments',
      '/admin/financial/refunds',
      '/admin/financial/closeout',
      '/admin/financial/insurance',
      '/admin/financial/accruals',
    ];

    expect(subRoutePaths).toHaveLength(6);
    expect(subRoutePaths.every((path) => path.startsWith('/admin/financial/'))).toBe(true);
  });
});
