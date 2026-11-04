# Implementation Plan: Dynamic Financial Accounting & Zero Hardcoding

**Branch**: `009-dynamic-financial-invoicing` | **Date**: 2026-11-04 | **Spec**: [specs/009-dynamic-financial-invoicing/spec.md](specs/009-dynamic-financial-invoicing/spec.md)

**Status**: Ready for Implementation  

---

## 1. Summary

Fix all hardcoding across the financial and billing modules by architecting a dynamic company accounting service. This eliminates magic strings (`'Nutrishift'`, `' - NS'`, `'1110 - Cash - NS'`, `'Main - NS'`), dynamically resolves chart of accounts and payment accounts from ERPNext metadata cached in Redis, tags all appointments with the active company, issues valid submitted `Sales Invoice` and `Payment Entry` documents upon payment collection without validation failures, filters out demo company data from the ledger, and provides retroactive invoicing for unbilled appointments.

---

## 2. Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`, no `any`)  
**Framework**: Next.js 16 (App Router, Turbopack, Server Actions)  
**Primary Dependencies**: Zod 3.x, ERPNext REST API (`src/lib/erpnext/client.ts`), Redis (`src/lib/redis/client.ts`)  
**Storage**: ERPNext v15 MariaDB, Redis cache (`clinic:company:{name}`)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Node.js 20+ / Windows / Linux production  
**Project Type**: Healthcare Clinical Modular Monolith Web Application  
**Performance Goals**: Sub-5ms Redis-cached company accounting resolution; sub-200ms invoice creation  
**Constraints**: Zero hardcoded strings for company, currency, accounts, or cost centers; Fail Loud on any accounting mismatch; strictly backward-compatible types  

---

## 3. Constitution & Engineering Principles Check

*GATE: Must pass before Phase 0 research. Re-evaluated post-design.*

| Principle / Rule | Compliance Status | Implementation Detail |
|---|---|---|
| **Fail Loud (Rule §1)** | ✅ PASS | All invoice and payment operations throw descriptive typed errors on validation failure. No silent `try/catch` or suppressed `console.warn`. |
| **No Hardcoded Values (Rule §2)** | ✅ PASS | Company name, accounts, cost centers, and currencies are resolved dynamically via `src/config/erpnext.ts` and `CompanyAccountingGateway`. |
| **Plan Before Act (Rule §3)** | ✅ PASS | Formal specification, research, data model, contracts, and implementation plan created and acknowledged. |
| **SOLID & Dependency Inversion** | ✅ PASS | Accounting resolution is abstracted behind `ICompanyAccountingGateway` with repository pattern; domain calculation is pure. |
| **Clean Code Standards** | ✅ PASS | Functions $\le 20$ lines; max nesting $\le 3$; strict Zod schemas at every boundary. |
| **Data Isolation** | ✅ PASS | Multi-company queries strictly filter by `['company', '=', activeCompany]`, completely eliminating demo records from clinic ledgers. |

---

## 4. Project Structure

### Documentation (this feature)
```text
specs/009-dynamic-financial-invoicing/
├── spec.md              # Requirements and problem analysis
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural decisions & research
├── data-model.md        # Entities, schemas, lifecycle flows
├── quickstart.md        # Runnable verification scenarios
├── contracts/
│   └── invoicing-contracts.ts # Typed interfaces & Zod schemas
└── tasks.md             # Implementation tasks (generated via /speckit-tasks)
```

### Source Code Layout
```text
src/
├── config/
│   └── erpnext.ts                                        # Centralized ERPNext company & account config
├── modules/
│   ├── billing/
│   │   ├── domain/
│   │   │   └── accounting.types.ts                       # Dynamic accounting profile types
│   │   ├── infrastructure/
│   │   │   └── company-accounting.gateway.ts             # Gateway fetching & caching ERPNext Company metadata
│   │   ├── service.ts                                    # Refactored: Dynamic account resolution
│   │   └── __tests__/
│   │       └── company-accounting.test.ts                # Unit tests for dynamic accounting
│   └── admin/
│       ├── financial.ts                                  # Refactored: Strict dynamic company filters
│       ├── financial-payments.ts                         # Refactored: Strict dynamic company filters
│       └── financial-accruals.ts                         # Refactored: Strict dynamic company filters
├── actions/
│   ├── admin.ts                                          # Refactored: Dynamic invoice/payment collection
│   └── financial.ts                                      # Added: invoiceUnbilledAppointmentAction
└── components/
    └── admin/
        └── AppointmentsDirectory.tsx                     # Added: Invoice status badge & manual invoice button
```

---

## 5. Execution Phases

### Phase 1: Central Configuration & Dynamic Accounting Gateway
1. Create `src/config/erpnext.ts` with centralized company presets (`ERPNEXT_CONFIG`).
2. Create `src/modules/billing/domain/accounting.types.ts` defining `CompanyAccountingProfile`.
3. Create `src/modules/billing/infrastructure/company-accounting.gateway.ts`:
   - `getCompanyAccountingProfile(companyName)`: queries ERPNext Company and caches in Redis.
   - `resolvePaymentModeAccount(mode, companyProfile)`: queries ERPNext `Mode of Payment Account`.
4. Refactor `src/modules/billing/service.ts`:
   - Remove hardcoded `const companySuffix = ' - NS'`.
   - Update `resolveIncomeAccount(itemCode, companyProfile)` to dynamically format or look up account heads using `companyProfile.abbr` and `companyProfile.defaultIncomeAccount`.

### Phase 2: Refactor Appointment Invoicing & Payment Collection
1. Update `bookAppointment` (`src/modules/appointments/application/book-appointment.action.ts`):
   - Dynamically inject `company: companyProfile.companyName` into the `Patient Appointment` payload.
2. Update `collectAppointmentPaymentAction` in `src/actions/admin.ts`:
   - Fetch dynamic `companyProfile` via `CompanyAccountingGateway`.
   - Create `Sales Invoice` with `company`, `cost_center`, `posting_date`, and dynamically resolved `income_account`.
   - Create `Payment Entry` with `company`, `paid_to` (resolved asset account), and `target_exchange_rate: 1.0`.
   - Update appointment document: set `ref_sales_invoice` and `invoiced = 1`.
   - Remove silent swallowing `try...catch` and fail loud if ERPNext returns validation errors.

### Phase 3: Financial Ledger Queries & Demo Isolation
1. In `src/modules/admin/financial.ts`:
   - Refactor `getFinancialOverview` and `getSalesInvoicesList` to append `['company', '=', companyProfile.companyName]` to all query filters.
2. In `src/modules/admin/financial-payments.ts`:
   - Refactor `getPaymentEntriesList` to filter by active company.
3. In `src/modules/admin/financial-accruals.ts` and `financial-refunds.ts`:
   - Ensure all queries isolate by active company.

### Phase 4: Retroactive Invoicing & Verification
1. Add `invoiceUnbilledAppointmentAction(appointmentId)` in `src/actions/financial.ts`:
   - Allows invoicing unbilled appointments (`HLC-APP-2026-00001` through `00019`) to link them to the ledger retroactively.
2. Run Vitest suite: `pnpm test`.
3. Run TypeScript check & build: `pnpm type-check && pnpm build`.
4. Verify on `http://localhost:3001/admin/financial/invoices` that demo company records are replaced by real clinic data.
