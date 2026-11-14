# Feature Specification: Digital Platform vs. Offline Clinic Financial Decoupling

**Feature Branch**: `039-digital-offline-financial-decoupling`  
**Feature Number**: `039`  
**Created**: 2026-11-08  
**Status**: Ready for Planning & Implementation  

---

## 1. Context & Business Rationale

Nutrishift operates as two distinct business engines under one brand:
1. **Engine A: Physical Brick-and-Mortar Clinics (Offline Operations)**:
   - Walk-in patient appointments, front-desk reception, physical examination rooms.
   - Payment channels: Cash in reception drawer (`1110`), Banque Misr physical card terminal / POS (`1220`), Egyptian local instant clearing via InstaPay (`1230`), and Vodafone Cash wallet (`1240`).
   - Revenue lines: In-clinic consultation exams (`4115`), follow-up revisits (`4125`), and InBody diagnostic body composition scans (`4130`).
   - Front-desk closeout: Physical cash drawer count matched against expected cash in daily closeout view.
2. **Engine B: Global Digital Platform (Online Operations)**:
   - Multi-locale web application supporting 7 regional variants (Egypt, Saudi Arabia, UAE, Gulf, Global) with multi-currency pricing (`EGP`, `USD`, `SAR`, `AED`).
   - Payment channel: Global Stripe checkout gateway (Cards, Apple Pay, Google Pay).
   - Revenue lines:
     - **Digital SaaS Subscriptions** (Starter, VIP, Intensive, Elite) with recurring billing, AI nutritionist tokens, and continuous care.
     - **Standalone Digital Products** (7 regional interactive HTML digital guides, metabolic workbooks, downloadable meal templates with 100% digital gross margin).
     - **Telehealth & Remote Consultations** (remote video calls with clinic doctors/dietitians booked and paid online).
   - Invoicing requirement: Webhook must generate official ERPNext `Sales Invoice` records recognizing revenue (preventing unallocated Customer Advances) and clear through `1250 - Stripe Clearing Account - NS`.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Online Stripe Subscription & Digital Product Invoicing (Priority: P1)

As a finance manager and digital customer, when I purchase a recurring subscription (e.g. VIP plan) or a standalone digital product on the website via Stripe, the system must immediately issue a submitted `Sales Invoice` and linked `Payment Entry` in ERPNext under the `Global Digital Platform` cost center and appropriate digital income account.

**Why this priority**: Currently, Stripe webhooks only call `recordPayment` (`Payment Entry`), leaving all online revenue unbilled and stuck in `2160 - Customer Advances` without crediting revenue.

**Independent Test**: Simulate or execute a Stripe checkout webhook with `type: 'subscription'` or `type: 'digital_product'`. Verify in ERPNext that:
1. A submitted `Sales Invoice` exists with items matching the tier or product.
2. The income account is `4170 - Digital SaaS Subscription Revenue - NS` or `4180 - Digital Products & Educational Guides - NS`.
3. The cost center is `Global Digital Platform - NS`.
4. A linked `Payment Entry` exists with `paid_to: 1250 - Stripe Clearing Account - NS`.

**Acceptance Scenarios**:
1. **Given** a Stripe checkout session for a VIP subscription ($99 / 2,900 EGP), **When** `checkout.session.completed` webhook arrives, **Then** ERPNext creates a submitted `Sales Invoice` credited to `4170` and a linked `Payment Entry` debited to `1250`.
2. **Given** a Stripe checkout session for a regional digital product ($29), **When** webhook arrives, **Then** ERPNext creates a submitted `Sales Invoice` credited to `4180` with `update_stock = 0`.

---

### User Story 2 - Online vs. Offline Appointment Revenue Routing (Priority: P1)

As an accountant, when an appointment is booked and billed, the system must deterministically route in-clinic physical appointments to `4115 - In-Clinic Consultation Fees - NS` (under `Physical Clinic Operations - NS`) and telehealth/video appointments to `4160 - Online & Telehealth Consultation Fees - NS` (under `Global Digital Platform - NS`).

**Why this priority**: Live consultation invoices previously misallocated to generic `4110 - Sales - NS` because `'كشف استشاري'` was not matched in `resolveIncomeAccount` and the company default was set to generic Sales.

**Independent Test**:
1. Bill an in-clinic consultation (`كشف استشاري` or walk-in). Verify invoice credits `4115 - In-Clinic Consultation Fees - NS` under cost center `Physical Clinic Operations - NS`.
2. Bill an online/telehealth appointment. Verify invoice credits `4160 - Online & Telehealth Consultation Fees - NS` under cost center `Global Digital Platform - NS`.

**Acceptance Scenarios**:
1. **Given** an appointment with billing item `كشف استشاري` or `consultation`, **When** payment is collected at the front desk, **Then** the invoice income account resolves to `4115 - In-Clinic Consultation Fees - NS`.
2. **Given** a telehealth video appointment booked online, **When** payment is collected, **Then** the invoice income account resolves to `4160 - Online & Telehealth Consultation Fees - NS`.

---

### User Story 3 - Offline Clinic Accounting Hygiene & Payment Modes (Priority: P2)

As a clinic receptionist and cashier, when a patient pays via Bank Wire Transfer or when the company accounting profile is loaded, all payment modes (Cash, POS Card, InstaPay, Vodafone Cash, Wire Transfer) must have valid, deterministic ledger accounts in ERPNext without fallback errors.

**Why this priority**: `Wire Transfer` was missing an account in `Mode of Payment Account`, and `Company/Nutrishift` had generic Sales as its default income account.

**Independent Test**:
1. Verify `Mode of Payment/Wire Transfer` has `1210 - Banque Misr Operating Account - NS` mapped.
2. Verify `Company/Nutrishift` has `default_income_account` set to `4115 - In-Clinic Consultation Fees - NS`.
3. Verify duplicate unnumbered legacy accounts in ERPNext are marked dormant/frozen and isolated from transaction entry to prevent GL reference corruption.

**Acceptance Scenarios**:
1. **Given** a payment collected with mode `Bank Transfer` or `Wire Transfer`, **When** the payment entry is submitted, **Then** `paid_to` resolves to `1210 - Banque Misr Operating Account - NS`.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST configure distinct ERPNext Chart of Accounts entries for digital operations:
  - `1250 - Stripe Clearing Account - NS` (Type: Bank, Currency: Multi-currency / USD)
  - `2175 - Deferred Digital SaaS Subscription Revenue - NS` (Type: Current Liability)
  - `4160 - Online & Telehealth Consultation Fees - NS` (Type: Income Account)
  - `4170 - Digital SaaS Subscription Revenue - NS` (Type: Income Account)
  - `4180 - Digital Products & Educational Guides - NS` (Type: Income Account)
  - `5125 - Doctor Telehealth Remote Fee Splits - NS` (Type: Expense Account)
  - `5135 - Stripe Processing & Gateway Fees - NS` (Type: Expense Account)
- **FR-002**: System MUST configure two operating Cost Centers in ERPNext under root `Nutrishift - NS`:
  - `Physical Clinic Operations - NS` (Cost center for all in-person clinic appointments and desk payments)
  - `Global Digital Platform - NS` (Cost center for all web subscriptions, digital products, and telehealth)
- **FR-003**: System MUST update [`src/app/api/webhooks/payments/route.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/app/api/webhooks/payments/route.ts) so that `checkout.session.completed` creates a submitted `Sales Invoice` (docstatus=1) with correct digital income account and cost center before recording the `Payment Entry`.
- **FR-004**: System MUST update [`CompanyAccountingGateway.resolveIncomeAccount`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/billing/infrastructure/company-accounting.gateway.ts#L116) to correctly match `كشف`, `استشارة`, `consultation` to `4115 - In-Clinic Consultation Fees - NS` and telehealth services to `4160 - Online & Telehealth Consultation Fees - NS`.
- **FR-005**: System MUST update `Company/Nutrishift` in ERPNext so `default_income_account = "4115 - In-Clinic Consultation Fees - NS"`.
- **FR-006**: System MUST map `Wire Transfer` in ERPNext `Mode of Payment` to `1210 - Banque Misr Operating Account - NS`.
- **FR-007**: System MUST support multi-currency Stripe checkouts (`USD`, `SAR`, `AED`, `EGP`) by recording `Payment Entry` with proper source exchange rate and currency headers, utilizing Stripe's settled currency or ERPNext base conversion rates.

---

## 4. Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of Stripe checkout sessions generate both a `Sales Invoice` and linked `Payment Entry` in ERPNext with zero unallocated customer advances.
- **SC-002**: 0% of consultation appointments post to generic `4110 - Sales - NS`.
- **SC-003**: P&L reporting in ERPNext can be filtered by Cost Center (`Physical Clinic Operations` vs `Global Digital Platform`) providing 100% isolated margin and revenue views.
- **SC-004**: All automated test suites (`pnpm test`, `pnpm type-check`, `pnpm build`) pass with zero errors.
