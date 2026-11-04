# Feature Spec: Doctor Accruals & Commission Calculation Engine (نظام مستحقات وعمولات الأطباء)

**Feature ID**: 007  
**Status**: Planning  
**Branch**: `007-doctor-accruals-commission`  
**Author**: Antigravity Pair Programmer  
**Date**: 2026-11-02  
**Parent Epic**: Financial Hub (`/admin/financial/accruals`)  

---

## 1. Overview

The **Doctor Accruals & Commission Calculation Engine** transitions the Phase 2 placeholder in `AccrualsLedgerView.tsx` into an automated, production-grade financial sub-system. It enables clinic directors and accountants to configure practitioner commission structures (percentage vs. fixed fee splits, with granular per-service overrides), compute earnings dynamically from realized front-desk patient payments, audit line-item doctor vs. clinic shares, and execute consolidated settlement disbursements directly against ERPNext `Healthcare Practitioner` and `Supplier` accounts.

---

## 2. Problem Statement

At Nutrishift:
1. **Manual / Offline Calculation**: Currently, calculating what each doctor or dietitian earned from consultations, follow-ups, and InBody tests is done outside the system or manually estimated, causing settlement disputes and delayed payroll closing.
2. **Receivable Risk (Unearned Accruals)**: If commission is recognized merely when an invoice is issued rather than when the patient pays, the clinic risks paying doctors for uncollected debts or bounced transfers.
3. **Refund Overpayment**: If a patient is refunded or a session is cancelled after billing, there is no automated mechanism to reverse the doctor's accrual, leading to clinic margin erosion.
4. **Placeholder in UI**: `src/app/admin/financial/accruals` renders a static "Phase 2 Roadmap" card with zero actual operational data.

---

## 3. Goals & Non-Goals

### Goals
- **Clean Architecture Domain Engine**: Pure calculation engine (`src/modules/admin/domain/accruals/`) isolating commission math from storage and network concerns.
- **Configurable Commission Contracts**: Support both default practitioner rates (`percentage` or `fixed_fee`) and service-specific overrides (e.g. InBody: 30%, Initial Consultation: 60%, Follow-up: 50%, Package visit: 250 EGP fixed).
- **Cash Realization Enforcement**: Doctor accruals are recognized strictly upon realized `Payment Entry` and settled `Sales Invoice` records, never on draft or overdue receivables.
- **Refund / Credit Note Reversals**: Automatically account for return sales invoices (`is_return=1`) and credit notes, deducting the doctor's share from the active statement.
- **Unified Executive & Audit Ledger**: In `/admin/financial/accruals`:
  - Top KPI cards: Total Realized Collections, Total Doctor Accruals, Clinic Retained Margin, Average Split %.
  - Practitioner Summary Ledger: Aggregated totals per doctor with payout readiness status.
  - Granular Audit Ledger: Transaction-level details with date, patient name, service item, gross collection, applied formula, doctor share, and clinic margin.
- **ERPNext Batch Settlement**: Enable one-click consolidated settlement that creates a formal ERPNext `Payment Entry` (paying the doctor's linked `Supplier` record from `1210 - Banque Misr Operating Account` or `1110 - Main Cash Drawer`) or `Journal Entry` (Debit `5120` Expense / Credit `2115` Accruals Payable).
- **Settings Integration**: Admin panel in clinic settings allowing management to edit doctor commission contracts without code deployments or database migrations.

### Non-Goals
- Automated bank API transfers (e.g., automated direct ACH/InstaPay payouts via bank API) — disbursements generate formal accounting records in ERPNext for finance team execution.
- Physician personal income tax filing and Egyptian payroll tax brackets (handled in ERPNext HR/Payroll module).

---

## 4. User Personas & Scenarios

### Persona 1: Clinic Owner / Medical Director
* **Scenario**: Wants to review monthly clinic profitability per doctor, ensuring the clinic maintains its minimum 35–40% operating margin to cover facility rent, marketing, and staff salaries.
* **Acceptance Criteria**: Dashboard displays both doctor share and clinic retained margin side-by-side with exportable summary.

### Persona 2: Clinic Accountant / Head Receptionist
* **Scenario**: Closes monthly doctor statements. Filters by Doctor and Date Range (`2026-10-01` to `2026-10-31`), verifies every visit corresponds to actual drawer cash or POS receipts, and clicks "Settle Period", which tags records as settled and posts the supplier payment in ERPNext.
* **Acceptance Criteria**: Full audit trail of invoice-to-payment matching; settlement modal requires confirmation and reports ERPNext voucher ID.

### Persona 3: Doctor / Dietitian
* **Scenario**: Reviews their commission report at the end of the shift or month, seeing exactly which patients they treated, the service provided, and the transparent breakdown of their earned fees.

---

## 5. Domain Rules & Business Logic

### Commission Scheme Types
1. **Percentage Split (`percentage`)**:
   $$\text{Doctor Share} = \text{Collected Amount} \times \left(\frac{\text{Rate}}{100}\right)$$
   $$\text{Clinic Margin} = \text{Collected Amount} - \text{Doctor Share}$$
2. **Fixed Fee (`fixed_fee`)**:
   $$\text{Doctor Share} = \min(\text{Collected Amount}, \text{Fixed Rate})$$
   $$\text{Clinic Margin} = \text{Collected Amount} - \text{Doctor Share}$$
3. **Per-Item Overrides**:
   If a rule is specifically defined for `item_code` (e.g., `consult_inbody`), the item rule supersedes the practitioner's default rule.

### Realization & Refund Rule
- **Payment-Backed Only**: Only invoices with `outstanding_amount == 0` or payments allocated to the invoice contribute to earned accruals.
- **Refund Netting**: If a credit note exists referencing the original invoice, the doctor share of the refunded amount is computed with the same formula and subtracted from the net payable.

---

## 6. ERPNext Accounting Mapping

| Entity | ERPNext DocType | Field / Account |
|---|---|---|
| Treating Doctor | `Healthcare Practitioner` | `name`, `practitioner_name` |
| Doctor Payout Account | `Supplier` | `supplier_name = "{Doctor Name} (Practitioner)"` |
| Doctor P&L Cost Center | `Cost Center` | `Dr. {Doctor Name} - NS` |
| Commission Expense Account | `Account` | `5120 - Doctor & Dietitian Professional Fee Splits - NS` |
| Accrued Liability Account | `Account` | `2115 - Doctor & Dietitian Accrued Fees Payable - NS` |
| Settlement Disbursement | `Payment Entry` (`payment_type: "Pay"`) | Party: `Supplier`, Paid From: `1210` or `1110` |

---

## 7. Non-Negotiable Architecture Constraints

1. **Nested Route Pattern**: View lives at `/admin/financial/accruals` (Next.js App Router route), never in-page URL query tabs (`?tab=accruals`).
2. **Naming & Layer Separation**:
   - Route: `src/app/admin/financial/accruals/page.tsx`
   - View: `src/components/admin/financial/views/AccrualsLedgerView.tsx`
   - Modules: `src/modules/admin/financial-accruals.ts` and `src/modules/admin/domain/accruals/`
   - Actions: `src/actions/financial-accruals.ts`
3. **No Hardcoded Values**: All labels, currencies, and messages use `src/lib/i18n/dictionaries.ts`.
4. **Fail Loud**: Zero silent fallbacks. Missing configuration or ERPNext network failure displays prominent alerts and throws typed domain errors.
5. **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors.
