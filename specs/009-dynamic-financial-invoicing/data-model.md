# Phase 1 Data Model: Dynamic Accounting & Invoicing

**Feature**: `009-dynamic-financial-invoicing`  
**Date**: 2026-11-04  

---

## 1. Domain Entities & Schemas

### Entity 1: `CompanyAccountingProfile`
Represents the runtime accounting configuration fetched from ERPNext and cached in Redis.

```typescript
export interface CompanyAccountingProfile {
  /** ERPNext Company name (e.g., 'Nutrishift') */
  companyName: string;
  /** Company abbreviation (e.g., 'NS') */
  abbr: string;
  /** Standard currency code (e.g., 'EGP') */
  defaultCurrency: string;
  /** Default Cost Center for income & expenses (e.g., 'Main - NS') */
  defaultCostCenter?: string;
  /** Default Accounts Receivable ledger account (e.g., '1310 - Debtors - NS') */
  defaultReceivableAccount?: string;
  /** Default Income account for services (e.g., '4115 - In-Clinic Consultation Fees - NS' or '4110 - Sales - NS') */
  defaultIncomeAccount?: string;
  /** Default Cash in Hand account (e.g., '1110 - Cash - NS') */
  defaultCashAccount?: string;
  /** Default Bank account (e.g., '1120 - Bank - NS') */
  defaultBankAccount?: string;
  /** Mapped accounts by Mode of Payment (Cash, Card, InstaPay, Vodafone Cash) */
  paymentModeAccounts: Record<string, string>;
  /** Timestamp when cached */
  cachedAt: number;
}
```

**Validation Schema (`Zod`)**:
```typescript
export const CompanyAccountingProfileSchema = z.object({
  companyName: z.string().min(1),
  abbr: z.string().min(1),
  defaultCurrency: z.string().min(3).default('EGP'),
  defaultCostCenter: z.string().optional(),
  defaultReceivableAccount: z.string().optional(),
  defaultIncomeAccount: z.string().optional(),
  defaultCashAccount: z.string().optional(),
  defaultBankAccount: z.string().optional(),
  paymentModeAccounts: z.record(z.string(), z.string()).default({}),
  cachedAt: z.number().default(() => Date.now()),
});
```

---

### Entity 2: `CreateAppointmentInvoiceInput`
Input payload required to dynamically generate a `Sales Invoice` in ERPNext linked to an appointment.

```typescript
export interface CreateAppointmentInvoiceInput {
  appointmentId: string;
  patientId: string;
  customerId: string;
  amount: number;
  itemCode?: string;
  itemName?: string;
  currency?: string;
  postingDate?: string;
  notes?: string;
}
```

**Validation Rules**:
- `appointmentId`: Valid `HLC-APP-YYYY-XXXXX` format.
- `patientId`: Non-empty string.
- `customerId`: Non-empty string.
- `amount`: Number $\ge 0$.
- `currency`: Default `'EGP'`.

---

### Entity 3: `CreateAppointmentPaymentEntryInput`
Input payload required to dynamically record an immutable double-entry `Payment Entry` in ERPNext.

```typescript
export interface CreateAppointmentPaymentEntryInput {
  appointmentId: string;
  salesInvoiceId?: string;
  customerId: string;
  amount: number;
  paymentMode: string;
  referenceNumber?: string;
  postingDate?: string;
  notes?: string;
}
```

**Validation Rules**:
- `amount`: Number $> 0$.
- `paymentMode`: One of `Cash`, `Card`, `Credit Card`, `InstaPay`, `Vodafone Cash`, `Bank Transfer`, `Insurance`.
- `referenceNumber`: Up to 100 characters.

---

## 2. State Transitions & Lifecycle

### Appointment Invoicing Flow

```
[Patient Appointment Created (Open / Invoiced=0)]
                       │
                       ▼
       Receptionist Collects Payment
                       │
                       ▼
      Fetch Dynamic Company Accounting Profile
         (Redis cache or ERPNext API)
                       │
                       ▼
         Resolve Item Income Account
       & Resolve Payment Mode Asset Account
                       │
                       ▼
  POST /api/resource/Sales Invoice (docstatus=1)
  { company, cost_center, income_account, net_fee }
                       │
                       ▼
  POST /api/resource/Payment Entry (docstatus=1)
  { company, paid_to, target_exchange_rate: 1, references: [Sales Invoice] }
                       │
                       ▼
  PUT /api/resource/Patient Appointment/{id}
  { ref_sales_invoice, invoiced: 1, custom_payment_status: 'Paid' }
                       │
                       ▼
  [Patient Appointment Updated (Invoiced=1, Linked to Sales Invoice)]
```

---

## 3. Data Integrity & Constraints

1. **Company Consistency Check**:
   Every child entity (`Sales Invoice Item`, `Payment Entry`, `Payment Schedule`) MUST share the same `company` as the parent document.
2. **Account Domain Validation**:
   The `income_account` MUST belong to the active `company`.
   The `paid_to` account MUST belong to the active `company`.
3. **Idempotency**:
   Payment submission is protected by Redis locks: `payment:appointment:{appointmentId}:{amount}:{mode}` with a 15-second TTL to prevent double charge or duplicate invoices.
