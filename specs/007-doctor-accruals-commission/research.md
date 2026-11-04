# Research & Architecture Decisions: Doctor Accruals & Commission Engine

**Feature**: `007-doctor-accruals-commission`  
**Status**: Completed  
**Date**: 2026-11-02  

---

## Decision 1: Accrual Realization Strategy

* **Decision**: Dynamic Period Aggregation based on Realized Collections (Payment Entries + Settled Sales Invoices).
* **Rationale**:
  1. **Accounting Safety**: Doctors must only be credited when revenue is physically collected at the clinic desk or bank, eliminating bad debt risks.
  2. **Zero Ledger Clutter**: Avoids creating hundreds of micro-journal entries in ERPNext every month for routine consultations.
  3. **Seamless Refund Handling**: When a return invoice or credit note is posted, the dynamic engine recalculates net payable without needing reverse-entry repair scripts.
  4. **Performance**: In-memory aggregation across monthly batches executes in <30ms in Next.js Server Components.
* **Alternatives Considered**:
  - *Per-Invoice Real-Time Journal Entry*: Immediate posting of Debit 5120 / Credit 2115 on every invoice payment. Rejected because it creates excessive transaction noise in Frappe and introduces complex failure modes during offline or network blips.
  - *Separate PostgreSQL / SQLite Local Database*: Storing accrual logs in a separate local SQL DB. Rejected because Nutrishift Portal is intentionally designed as a stateless application layer backed by ERPNext and Redis.

---

## Decision 2: Commission Rule Configuration Storage

* **Decision**: Port & Adapter Pattern (`ICommissionRuleRepository`) implemented via Redis Cache backed by ERPNext `nutrishift_clinic_defaults` Note DocType.
* **Rationale**:
  1. **Sub-millisecond Retrieval**: Commission rules are warm in Redis (<1ms), allowing fast calculation across hundreds of transactions.
  2. **Zero ERPNext Schema Migrations**: No need for custom Python apps, bench migrations, or developer mode DocTypes in ERPNext v15.
  3. **Clean Architecture Compliance**: The calculation domain depends strictly on the `ICommissionRuleRepository` port. If Nutrishift later moves rules to native DocTypes, only the adapter changes.
* **Alternatives Considered**:
  - *Custom Frappe DocType (`Doctor Commission Structure`)*: Evaluated and rejected for current phase due to HTTP latency (300ms–1s per query join) and deployment complexity on hosted ERPNext instances.
  - *Hardcoded Constant Arrays*: Rejected as a violation of Rule §2 (No Hardcoded Values).

---

## Decision 3: ERPNext Settlement Primitive

* **Decision**: Consolidated `Payment Entry` (`payment_type: "Pay"`, `party_type: "Supplier"`) against the doctor's linked Supplier profile.
* **Rationale**:
  1. Follows the blueprint established in `project-docs/erpnext-financial-architecture-review.md` and `scripts/erpnext-finance/03-setup-new-doctor.js`.
  2. Directly clears the clinic's liability while crediting the practitioner's payout account.
  3. Allows bank reconciliation with `1210 - Banque Misr Operating Account` or cashier drawer accounting with `1110 - Main Reception Cash Drawer`.
* **Alternatives Considered**:
  - *Multi-line Journal Entry*: Useful for complex allocations, but does not generate standard ERPNext supplier payment vouchers or remittance advice slips.

---

## Decision 4: Practitioner Attribution & Service Matching

* **Decision**: Multi-tier practitioner resolution:
  1. **Tier 1 (Direct Reference)**: `practitioner` field on `Patient Appointment` linked to the `Sales Invoice`.
  2. **Tier 2 (Line-Item Attribution)**: `practitioner` custom field or item code convention (e.g. `consult_dr_sara_mohamed`).
  3. **Tier 3 (Service Allocation)**: Items matched against `practitionerServices` mapping in clinic settings.
* **Rationale**: Guarantees zero missed transactions regardless of whether reception billed via the Quick Patient Modal, Appointment Desk, or POS Terminal.

---

## Decision 5: UI/UX & Routing Architecture

* **Decision**: Dedicated Next.js App Router route at `/admin/financial/accruals` rendering `AccrualsLedgerView.tsx`, with executive KPI summary, practitioner breakdown cards, granular audit ledger, and a `SettleAccrualsDialog`.
* **Rationale**:
  - Strict compliance with `AGENTS.md` Directive: *Nested Routes Over Query Tabs for Independent Views* and *Components vs Views Separation*.
  - Full deep linking support (`/admin/financial/accruals?practitioner=Dr.+Nada&month=2026-10`).
