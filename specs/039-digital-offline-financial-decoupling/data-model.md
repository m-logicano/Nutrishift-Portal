# Phase 1 Data Model: Digital vs. Offline Financial Decoupling

**Feature**: `039-digital-offline-financial-decoupling`  
**Date**: 2026-11-08  

---

## 1. Domain Entities & Schemas

### Entity 1: `DigitalCheckoutInvoiceInput`
Data structure required to generate a `Sales Invoice` from a Stripe checkout session for a digital subscription or standalone digital product.

```typescript
export interface DigitalCheckoutInvoiceInput {
  sessionId: string;
  paymentIntentId: string;
  patientId: string;
  customerId: string;
  customerEmail: string;
  customerName?: string;
  type: 'subscription' | 'digital_product' | 'telehealth';
  itemCode: string;
  itemName: string;
  amount: number;
  currency: string; // 'USD' | 'EGP' | 'SAR' | 'AED'
  postingDate: string; // YYYY-MM-DD
  metadata?: Record<string, string>;
}
```

**Validation Schema (`Zod`)**:
```typescript
export const DigitalCheckoutInvoiceInputSchema = z.object({
  sessionId: z.string().min(1),
  paymentIntentId: z.string().min(1),
  patientId: z.string().min(1),
  customerId: z.string().min(1),
  customerEmail: z.string().email(),
  customerName: z.string().optional(),
  type: z.enum(['subscription', 'digital_product', 'telehealth']),
  itemCode: z.string().min(1),
  itemName: z.string().min(1),
  amount: z.number().positive(),
  currency: z.string().min(3).default('USD'),
  postingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  metadata: z.record(z.string(), z.string()).optional(),
});
```

---

### Entity 2: `ServiceIncomeRouting`
Maps service categories to their designated ERPNext Income Accounts and Cost Centers.

```typescript
export interface ServiceIncomeRouting {
  serviceType: 'in_clinic_consultation' | 'telehealth_consultation' | 'revisit' | 'inbody' | 'clinic_package' | 'digital_subscription' | 'digital_product' | 'retail_product';
  incomeAccount: string;
  costCenter: string;
  requiresInventoryUpdate: boolean;
}
```

**Canonical Routing Mapping Table**:
| Service Type | Target Income Account | Target Cost Center | `update_stock` |
|:---|:---|:---|:---:|
| `in_clinic_consultation` | `4115 - In-Clinic Consultation Fees - NS` | `Physical Clinic Operations - NS` | 0 |
| `telehealth_consultation` | `4160 - Online & Telehealth Consultation Fees - NS` | `Global Digital Platform - NS` | 0 |
| `revisit` | `4125 - Patient Revisit & Follow-up Fees - NS` | `Physical Clinic Operations - NS` | 0 |
| `inbody` | `4130 - InBody Body Composition Analysis Fees - NS` | `Physical Clinic Operations - NS` | 0 |
| `clinic_package` | `4140 - Clinical Nutrition Package Subscriptions - NS` | `Physical Clinic Operations - NS` | 0 |
| `digital_subscription` | `4170 - Digital SaaS Subscription Revenue - NS` | `Global Digital Platform - NS` | 0 |
| `digital_product` | `4180 - Digital Products & Educational Guides - NS` | `Global Digital Platform - NS` | 0 |
| `retail_product` | `4110 - Sales - NS` | `Physical Clinic Operations - NS` | 1 |

---

### Entity 3: `Updated CompanyAccountingProfile`
Enriches the existing profile cached in Redis with segregated digital accounts and cost centers.

```typescript
export interface EnhancedCompanyAccountingProfile {
  companyName: string;
  abbr: string;
  defaultCurrency: string; // 'EGP'
  
  // Cost Centers
  defaultCostCenter: string; // 'Physical Clinic Operations - NS'
  digitalCostCenter: string; // 'Global Digital Platform - NS'

  // Accounts
  defaultReceivableAccount: string; // '1310 - Debtors - NS'
  defaultIncomeAccount: string; // '4115 - In-Clinic Consultation Fees - NS'
  defaultCashAccount: string; // '1110 - Cash - NS'
  defaultBankAccount: string; // '1210 - Banque Misr Operating Account - NS'
  stripeClearingAccount: string; // '1250 - Stripe Clearing Account - NS'
  
  // Income Account Sub-types
  inClinicIncomeAccount: string; // '4115 - In-Clinic Consultation Fees - NS'
  telehealthIncomeAccount: string; // '4160 - Online & Telehealth Consultation Fees - NS'
  digitalSubIncomeAccount: string; // '4170 - Digital SaaS Subscription Revenue - NS'
  digitalProductIncomeAccount: string; // '4180 - Digital Products & Educational Guides - NS'

  // Payment Mode Accounts
  paymentModeAccounts: Record<string, string>;
  cachedAt: number;
}
```

---

## 2. State Transitions & Lifecycle

### Stripe Checkout Automated Invoicing Lifecycle

```
[Stripe Customer Pays on Web Storefront / Portal]
                        │
                        ▼
       [checkout.session.completed Webhook]
                        │
                        ▼
          Verify Signature & Redis Lock
                        │
                        ▼
         Resolve Digital Invoicing Input
     (Customer ID, Plan Tier / Product Code)
                        │
                        ▼
    POST /api/resource/Sales Invoice (docstatus=1)
    - Company: Nutrishift
    - Cost Center: Global Digital Platform - NS
    - Income Account: 4170 (Sub) or 4180 (Guide)
    - Currency: session.currency
    - Amount: session.amount_total / 100
                        │
                        ▼
    POST /api/resource/Payment Entry (docstatus=1)
    - Mode of Payment: Stripe
    - Paid To: 1250 - Stripe Clearing Account - NS
    - Reference: Sales Invoice Name
                        │
                        ▼
    [Patient Subscription Tier Updated & Entitlements Unlocked]
```
