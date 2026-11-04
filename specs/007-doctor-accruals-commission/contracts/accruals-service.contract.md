# Contract: Accruals Domain Service & Ports

**Feature**: `007-doctor-accruals-commission`  
**Status**: Draft  
**Date**: 2026-11-02  

---

## 1. Domain Ports (Interfaces)

### 1.1 Commission Rule Repository Port (`ICommissionRuleRepository`)

```typescript
export interface ICommissionRuleRepository {
  /**
   * Retrieves commission rules for all active practitioners.
   */
  getAllRules(): Promise<Map<string, CommissionRule>>;

  /**
   * Retrieves a specific practitioner's rule, falling back to clinic default if not customized.
   */
  getRuleByPractitionerId(practitionerId: string): Promise<CommissionRule>;

  /**
   * Saves/updates commission rules for one or more practitioners.
   */
  saveRules(rules: Record<string, CommissionRule>): Promise<void>;
}
```

### 1.2 ERPNext Financial Gateway Port (`IAccrualsFinancialGateway`)

```typescript
export interface IAccrualsFinancialGateway {
  /**
   * Fetches realized payment entries and paid sales invoices for the given date range.
   */
  getRealizedTransactions(filters: {
    startDate: string;
    endDate: string;
    practitionerId?: string;
  }): Promise<{
    payments: PaymentEntryRecord[];
    invoices: SalesInvoiceRecord[];
    creditNotes: SalesInvoiceRecord[];
  }>;

  /**
   * Posts a consolidated Supplier Payment Entry to ERPNext to settle practitioner fees.
   */
  createSupplierDisbursement(params: {
    supplierName: string;
    amount: number;
    paidFromAccount: string;
    modeOfPayment: string;
    postingDate: string;
    referenceNo?: string;
    remarks?: string;
    idempotencyKey: string;
  }): Promise<{ voucherId: string }>;
}
```

---

## 2. Calculation Domain Service Contract (`IAccrualCalculationEngine`)

```typescript
export interface IAccrualCalculationEngine {
  /**
   * Pure function: calculates the split for a single transaction item against a practitioner rule.
   */
  calculateItemSplit(
    item: { itemCode: string; amount: number; isReturn?: boolean },
    rule: CommissionRule
  ): {
    appliedScheme: 'percentage' | 'fixed_fee';
    appliedRate: number;
    doctorShare: number;
    clinicMargin: number;
  };

  /**
   * Aggregates line items into executive metrics and practitioner summaries.
   */
  aggregateAccruals(
    lineItems: AccrualLineItem[],
    period: { startDate: string; endDate: string }
  ): {
    metrics: AccrualsOverviewMetrics;
    summaries: PractitionerAccrualSummary[];
  };
}
```
