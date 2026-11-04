# Implementation Plan: Doctor Accruals & Commission Calculation Engine

**Branch**: `007-doctor-accruals-commission` | **Date**: 2026-11-02 | **Spec**: `specs/007-doctor-accruals-commission/spec.md`  
**Status**: Ready for Implementation  

---

## 1. Executive Summary

Implement an automated, Clean Architecture Doctor Accruals & Commission Engine that calculates practitioner earnings dynamically from realized front-desk patient payments (`Payment Entry` & settled `Sales Invoice`), provides comprehensive executive overview metrics and granular transaction audit ledgers in `/admin/financial/accruals`, handles refund netting automatically, and executes consolidated payout disbursements directly against ERPNext `Healthcare Practitioner` and `Supplier` accounts.

---

## 2. Technical Context

**Framework**: Next.js 16 (App Router, Turbopack, Server Actions, PPR, `use cache`)  
**Language**: TypeScript 5.x (`strict: true`, no `any`)  
**Architecture Pattern**: Clean Architecture (Pure Domain -> Application Use Cases -> Ports -> Adapters) within a Next.js Modular Monolith  
**Storage / Backend**: ERPNext v15 REST API (`src/lib/erpnext/client.ts`), Redis Cache (`src/lib/redis/client.ts`)  
**UI Library**: Tailwind CSS 4, shadcn/ui, Lucide React  
**Validation**: Zod 3.x (schemas on client and server)  
**Testing**: Vitest (`pnpm test`)  
**Performance Budget**: Sub-50ms accrual aggregation; sub-2ms rule resolution via Redis; sub-200ms page render  

---

## 3. Constitution Check

*GATE: Must pass before Phase 0 research. Re-evaluated post-design.*

| Principle / Rule | Compliance Status | Justification / Implementation Note |
|---|---|---|
| **No Silent Fallbacks (Fail Loud)** | ✅ PASS | Calculations throw typed `AccrualCalculationError` on corrupted data; failed disbursements report error banners without silent fallback. |
| **No Hardcoded Values** | ✅ PASS | All commission accounts (`5120`, `2115`), labels, and currencies live in `src/config/` and `src/lib/i18n/dictionaries.ts`. |
| **Nested Routes over Query Tabs** | ✅ PASS | Renders strictly at `/admin/financial/accruals` route with Next.js App Router sub-navigation, never `?tab=accruals`. |
| **Components vs Views Separation** | ✅ PASS | Reusable UI widgets in `components/admin/financial/`, full ledger view in `components/admin/financial/views/AccrualsLedgerView.tsx`, page in `app/admin/financial/accruals/page.tsx`. |
| **SOLID & Dependency Inversion** | ✅ PASS | Core math logic lives in a pure domain model (`domain/accruals`) isolated behind `ICommissionRuleRepository` and `IAccrualsGateway` ports. |
| **Clean Code Limits** | ✅ PASS | Functions ≤ 20 lines; max nesting ≤ 3; strict typing; no commented-out code. |

---

## 4. Layer & Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│ Presentation Layer (React Client Views & Dialogs)           │
│ src/components/admin/financial/views/AccrualsLedgerView.tsx │
│   ├── AccrualsOverviewCards.tsx (Executive KPI Summary)     │
│   ├── PractitionerAccrualsTable.tsx (Doctor Breakdown)      │
│   ├── AccrualsAuditTable.tsx (Transaction Split Ledger)     │
│   └── SettleAccrualsDialog.tsx (ERPNext Disbursement Modal) │
└──────────────────────────────┬──────────────────────────────┘
                               │ Server Actions
┌──────────────────────────────▼──────────────────────────────┐
│ Application / Action Layer                                  │
│ src/actions/financial-accruals.ts                           │
│   ├── getAccrualsLedgerAction                               │
│   ├── getPractitionerCommissionRulesAction                  │
│   ├── savePractitionerCommissionRulesAction                 │
│   └── settlePractitionerAccrualsAction                      │
└──────────────────────────────┬──────────────────────────────┘
                               │ Domain Logic & Use Cases
┌──────────────────────────────▼──────────────────────────────┐
│ Business Domain Layer (Pure TypeScript Logic)               │
│ src/modules/admin/domain/accruals/                          │
│   ├── accrual-calculator.ts (calculateItemSplit, aggregate) │
│   ├── accrual-types.ts (Zod schemas, entities)              │
│   └── commission-rules.ts (Rule resolution & hierarchy)     │
└──────────────────────────────┬──────────────────────────────┘
                               │ Repository / Gateway Ports
┌──────────────────────────────▼──────────────────────────────┐
│ Infrastructure Adapters Layer                               │
│ src/modules/admin/infrastructure/accruals/                  │
│   ├── redis-commission-rules.repo.ts (ICommissionRuleRepo)  │
│   └── erpnext-accruals.gateway.ts (IAccrualsGateway)        │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. File Change Inventory

### New Files to Create

1. `src/modules/admin/domain/accruals/accrual-types.ts`:
   - Zod schemas and TypeScript types for `CommissionRule`, `AccrualLineItem`, `PractitionerAccrualSummary`, `AccrualsOverviewMetrics`, `SettleAccrualsInput`.
2. `src/modules/admin/domain/accruals/accrual-calculator.ts`:
   - Pure domain functions: `calculateItemSplit()` and `aggregateAccruals()`.
3. `src/modules/admin/domain/accruals/commission-rules.ts`:
   - Domain rule matching logic (item override precedence over practitioner default).
4. `src/modules/admin/infrastructure/accruals/commission-rules.repo.ts`:
   - Implementation of `ICommissionRuleRepository` using Redis + ERPNext Note fallback.
5. `src/modules/admin/infrastructure/accruals/erpnext-accruals.gateway.ts`:
   - Implementation of `IAccrualsFinancialGateway` for querying payments/invoices and posting supplier payment entries.
6. `src/actions/financial-accruals.ts`:
   - Server Actions with Zod validation and authentication guards.
7. `src/components/admin/financial/AccrualsOverviewCards.tsx`:
   - 4 executive metric cards (Gross Revenue, Doctor Accruals, Clinic Margin, Effective Split %).
8. `src/components/admin/financial/PractitionerAccrualsTable.tsx`:
   - Summary table per doctor with visits, earnings, margin, and settlement button.
9. `src/components/admin/financial/AccrualsAuditTable.tsx`:
   - Detailed transaction ledger with item split breakdown.
10. `src/components/admin/financial/SettleAccrualsDialog.tsx`:
    - Modal dialog for confirming and posting payouts to ERPNext.
11. `src/components/admin/settings/PractitionerCommissionPanel.tsx`:
    - Settings panel in Clinic Settings to configure doctor splits (% or fixed EGP) and item overrides.
12. `test/accruals-calculator.test.ts`:
    - Comprehensive unit tests covering percentage splits, fixed fees, item overrides, and refund netting.

### Files to Modify

1. `src/components/admin/financial/views/AccrualsLedgerView.tsx`:
   - Replace placeholder card with the complete interactive Accruals Ledger View.
2. `src/app/admin/financial/accruals/page.tsx`:
   - Elevate data fetching to Server Component using `getAccrualsLedger()`.
3. `src/lib/i18n/dictionaries.ts`:
   - Add dictionary entries for doctor accruals, commission rates, settlements, and audit labels.
4. `src/modules/admin/clinic-settings.ts`:
   - Add `practitionerCommissionRules` field to `ClinicDefaultsSchema` for seamless persistence.
5. `src/app/admin/settings/page.tsx` (or settings manager):
   - Wire up `PractitionerCommissionPanel`.

---

## 6. Phased Implementation Roadmap

### Phase 1: Pure Domain Layer & Calculation Tests (TDD)
- Create `accrual-types.ts`, `accrual-calculator.ts`, and `commission-rules.ts`.
- Write exhaustive unit tests in `test/accruals-calculator.test.ts` (test percentage math, fixed fees, item overrides, zero amounts, and return invoice reversals).
- Verify all unit tests pass green.

### Phase 2: Infrastructure Adapters & Server Actions
- Implement `commission-rules.repo.ts` (Redis + ERPNext Note store).
- Implement `erpnext-accruals.gateway.ts` (fetch realized payments, match with invoices, post disbursement `Payment Entry`).
- Implement Server Actions in `src/actions/financial-accruals.ts`.
- Write integration tests.

### Phase 3: UI View Components & Route Elevation
- Build `AccrualsOverviewCards.tsx`, `PractitionerAccrualsTable.tsx`, and `AccrualsAuditTable.tsx`.
- Build `SettleAccrualsDialog.tsx` with confirmation and error handling.
- Refactor `AccrualsLedgerView.tsx` to integrate these sub-components.
- Elevate `src/app/admin/financial/accruals/page.tsx` to pass initial server-fetched data.

### Phase 4: Clinic Settings Commission Management Panel
- Build `PractitionerCommissionPanel.tsx` in `src/components/admin/settings/`.
- Allow administrators to toggle between percentage and fixed fee, and set per-service overrides.
- Connect with `savePractitionerCommissionRulesAction`.

### Phase 5: Verification Gate & End-to-End Audit
- Run full verification suite: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- Validate manual test scenarios in browser.
