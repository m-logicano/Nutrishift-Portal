# Phase 0 Research: Digital Platform vs. Offline Clinic Financial Decoupling

**Feature**: `039-digital-offline-financial-decoupling`  
**Date**: 2026-11-08  
**Author**: Antigravity Assistant  

---

## 1. Research Topics & Architectural Decisions

### Decision 1: Cost Centers vs. Multiple Companies

- **Context**: Nutrishift operates both physical walk-in clinics and a global digital SaaS & digital product platform with multi-locale storefronts.
- **Options Evaluated**:
  1. *Dual Legal Companies in ERPNext (`Nutrishift Clinic` and `Nutrishift Global`)*:
     - Pros: Complete separation of balance sheets.
     - Cons: Doubles maintenance overhead, requires separate chart of accounts, complicates consolidated tax filing under the Egyptian single tax registration, and breaks shared doctor master records.
  2. *Single Company (`Nutrishift`) with Hierarchical Operating Cost Centers*:
     - Pros: Standard enterprise accounting practice. Creates two distinct P&L streams (`Physical Clinic Operations - NS` and `Global Digital Platform - NS`). Enables instant segment profitability reporting while sharing unified doctors, patients, and banking roots.
     - Cons: Requires strictly enforcing cost center assignment on all transactions.
- **Decision**: **Option 2 (Hierarchical Cost Centers)**.
- **Implementation**: Under root `Nutrishift - NS`, create:
  - `Physical Clinic Operations - NS`
  - `Global Digital Platform - NS`

---

### Decision 2: Invoicing in Stripe Checkout Webhooks

- **Context**: In [`src/app/api/webhooks/payments/route.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/app/api/webhooks/payments/route.ts#L33-L72), a successful checkout session calls `recordPayment` (`Payment Entry`), but never creates a `Sales Invoice`.
- **Accounting Defect**: In double-entry accounting, an unallocated `Payment Entry` credits `2160 - Customer Advances`. Revenue is **never recognized** on the income statement, leading to an artificially depressed revenue report.
- **Options Evaluated**:
  1. *Post Journal Entry (GL Entry directly)*:
     - Rejected: Bypasses ERPNext sales tax, billing registers, and customer statement ledgers.
  2. *Two-Step Transaction (Sales Invoice + Linked Payment Entry)*:
     - Step 1: POST submitted `Sales Invoice` (`docstatus = 1`) with appropriate item and income account (`4170` for subscriptions, `4180` for digital products), cost center `Global Digital Platform`, and customer details.
     - Step 2: POST submitted `Payment Entry` (`docstatus = 1`) with `paid_to = 1250 - Stripe Clearing Account - NS`, linked as a payment reference to the created invoice.
- **Decision**: **Option 2**.
- **Rationale**: Complies with Constitution Principle I (Fail Loud) and Principle IV (Standard ERPNext integration). Every digital customer gets an official sales invoice, and revenue is correctly credited to digital income.

---

### Decision 3: Chart of Accounts Digital Expansion

- **Context**: The existing chart of accounts lacks designated accounts for online/digital products, telehealth, and Stripe clearing.
- **Accounts Required**:
  1. `1250 - Stripe Clearing Account - NS` (Root 1000 - Bank Accounts): Dedicated asset clearing account for Stripe collections before bank payouts.
  2. `2175 - Deferred Digital SaaS Subscription Revenue - NS` (Root 2000 - Current Liabilities): For recurring subscription revenue recognition.
  3. `4160 - Online & Telehealth Consultation Fees - NS` (Root 4000 - Direct Income): Remote video appointments.
  4. `4170 - Digital SaaS Subscription Revenue - NS` (Root 4000 - Direct Income): Monthly/annual portal plans (Starter, VIP, Intensive, Elite).
  5. `4180 - Digital Products & Educational Guides - NS` (Root 4000 - Direct Income): Standalone interactive HTML guides and workbooks (7 regional variants).
  6. `5125 - Doctor Telehealth Remote Fee Splits - NS` (Root 5000 - Direct Costs): Commission split for remote video exams.
  7. `5135 - Stripe Processing & Gateway Fees - NS` (Root 5000 - Direct Costs): Stripe 2.9% + $0.30 merchant discount fees.

---

### Decision 4: Resolution Logic for Clinic & Telehealth Incomes

- **Context**: Live invoice `ACC-SINV-2026-00020` was mistakenly posted to generic `4110 - Sales - NS` because `'كشف استشاري'` did not match the conditions in `resolveIncomeAccount`, and `Company/Nutrishift` default income was `4110`.
- **Resolution Algorithm**:
  1. If appointment type or service code indicates telehealth/online (`online`, `telehealth`, `video`, `عن بعد`):
     $\rightarrow$ Return `4160 - Online & Telehealth Consultation Fees - NS`.
  2. If code indicates follow-up/revisit (`revisit`, `follow`, `اعادة`):
     $\rightarrow$ Return `4125 - Patient Revisit & Follow-up Fees - NS`.
  3. If code indicates InBody/lab (`inbody`, `lab`, `تحليل`, `قياس`):
     $\rightarrow$ Return `4130 - InBody Body Composition Analysis Fees - NS`.
  4. If code indicates package/subscription (`package`, `sub`, `باقة`):
     $\rightarrow$ Return `4140 - Clinical Nutrition Package Subscriptions - NS`.
  5. If code indicates in-clinic consultation (`consult`, `كشف`, `استشارة`, `exam`):
     $\rightarrow$ Return `4115 - In-Clinic Consultation Fees - NS`.
  6. Fallback: Return `companyProfile.defaultIncomeAccount` (which will be updated to `4115`).

---

### Decision 5: Multi-Currency Handling (Stripe vs EGP Base)

- **Context**: Nutrishift base functional currency is `EGP`. Stripe processes charges in `USD`, `SAR`, `AED`, `EGP`.
- **Implementation Strategy**:
  - `Sales Invoice`: Set `currency` to the checkout currency (e.g. `USD`). Set `conversion_rate` from live exchange or default.
  - `Payment Entry`: Set `paid_from_account_currency` to checkout currency, and `paid_to_account_currency` to `1250 - Stripe Clearing Account - NS` currency (`USD` or `EGP`).
  - Frappe double-entry accounting natively maintains both transactional currency balance and base currency balance (`base_grand_total` in `EGP`).
  - Differences upon bank deposit post cleanly to `5219 - Exchange Gain/Loss - NS`.
