# Tasks: Digital vs. Offline Financial Decoupling

**Input**: Design documents from `/specs/039-digital-offline-financial-decoupling/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`  

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Associated User Story (`US1`, `US2`, `US3`)
- Exact file paths included in every task

---

## Phase 1: Setup & ERPNext Configuration

**Purpose**: Establish live Cost Centers and accounts in ERPNext, and fix company defaults.

- [X] T001 [US2] Configure ERPNext Cost Centers (`Physical Clinic Operations - NS` and `Global Digital Platform - NS`) under `Nutrishift - NS`.
- [X] T002 [US1] Create ERPNext Accounts (`1250 - Stripe Clearing Account - NS`, `2175 - Deferred Digital SaaS Subscription Revenue - NS`, `4160 - Online & Telehealth Consultation Fees - NS`, `4170 - Digital SaaS Subscription Revenue - NS`, `4180 - Digital Products & Educational Guides - NS`, `5125 - Doctor Telehealth Remote Fee Splits - NS`, `5135 - Stripe Processing & Gateway Fees - NS`).
- [X] T003 [US3] Update ERPNext `Company/Nutrishift` default income account to `4115 - In-Clinic Consultation Fees - NS` and link deferred revenue account `2170`.
- [X] T004 [US3] Map `Mode of Payment/Wire Transfer` in ERPNext to `1210 - Banque Misr Operating Account - NS`.

---

## Phase 2: Offline Clinic Accounting Fixes

**Purpose**: Fix consultation income account misallocation and update configuration.

- [X] T005 [P] [US3] Update `src/config/erpnext.ts` to centralize digital accounts and cost center constants.
- [X] T006 [US2] Update `CompanyAccountingGateway` in `src/modules/billing/infrastructure/company-accounting.gateway.ts` to match `كشف`, `استشارة`, `consult` to `4115`, match telehealth to `4160`, and expose digital cost center and account properties.
- [X] T007 [P] [US2] Update unit tests in `src/modules/billing/__tests__/company-accounting.test.ts` to verify in-clinic vs telehealth vs package account resolution.

---

## Phase 3: Digital Invoicing & Stripe Webhook Integration

**Purpose**: Ensure online Stripe payments generate submitted `Sales Invoice` and linked `Payment Entry` documents.

- [X] T008 [US1] Implement `recordDigitalCheckoutInvoice` in `src/modules/billing/service.ts` to create submitted `Sales Invoice` (docstatus=1) and linked `Payment Entry` (paid_to: 1250) for digital checkouts.
- [X] T009 [US1] Update `src/app/api/webhooks/payments/route.ts` to invoke `recordDigitalCheckoutInvoice` on `checkout.session.completed` for subscriptions and digital products.

---

## Phase 4: Polish & Verification Gate

**Purpose**: End-to-end verification and quality gate.

- [X] T010 [US1] [US2] [US3] Execute verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and verify all scenarios pass.
