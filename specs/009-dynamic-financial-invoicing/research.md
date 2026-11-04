# Phase 0 Research: Dynamic Financial Accounting & Zero Hardcoding

**Feature**: `009-dynamic-financial-invoicing`  
**Date**: 2026-11-04  
**Author**: Antigravity Assistant  

---

## 1. Research Topics & Decisions

### Decision 1: Dynamic Company Resolution & Caching

- **Problem**: Previously, company names and suffixes (`'Nutrishift'`, `' - NS'`) were scattered and hardcoded across `src/modules/billing/service.ts`, while omitted from `src/actions/admin.ts`. ERPNext defaulted to `Nutrishift (Demo)`, causing cross-company validation errors (`ValidationError 417`).
- **Options Evaluated**:
  1. *Inline String Replacements*: Hardcode `'Nutrishift'` in `admin.ts`. (Rejected: Fails Rule §2 "No Hardcoded Values", breaks in multi-tenant/multi-branch setups).
  2. *Environment Variable Only*: Read `process.env.ERPNEXT_DEFAULT_COMPANY`. (Partially viable, but lacks account details like `abbr`, `cost_center`, `default_receivable_account`).
  3. *Dynamic Company Accounting Profile via Redis-Cached Gateway*: Configuration provides `ERPNEXT_DEFAULT_COMPANY` (defaulting to clinic defaults), and a dedicated `CompanyAccountingGateway` queries ERPNext's `/api/resource/Company/{name}` to obtain live metadata, caching it in Redis for 1 hour.
- **Decision**: **Option 3**. The gateway fetches `name`, `abbr`, `default_currency`, `cost_center`, `default_receivable_account`, `default_income_account`, `default_cash_account`, and `default_bank_account`.
- **Rationale**: Eliminates all magic string dependencies and ensures that if company settings or chart of accounts are modified in ERPNext, the portal adapts automatically with zero downtime.

---

### Decision 2: Dynamic Payment Mode Account Resolution

- **Problem**: When creating a `Payment Entry`, ERPNext requires `paid_to` (the Cash/Bank asset account) and `target_exchange_rate`. Hardcoding `'1110 - Cash - NS'` fails if the chart of accounts changes or in other branches.
- **Options Evaluated**:
  1. *Static Mapping Dictionary*: Define `{ Cash: '1110 - Cash - NS' }` in a config file. (Better than inline code, but still hardcodes accounts).
  2. *Query ERPNext `Mode of Payment Account`*: ERPNext's standard architecture links each `Mode of Payment` to a specific ledger account per company in a child table (`Mode of Payment Account`).
- **Decision**: **Option 2**. Query `/api/resource/Mode of Payment/{mode}` or `/api/resource/Mode of Payment Account?filters=[["company","=","..."]]` and cache the mapping in Redis alongside the company profile.
- **Fallback**: If no custom account is set for the payment mode, fall back to `company.default_cash_account` for cash-like modes, and `company.default_bank_account` for electronic modes.
- **Rationale**: Strictly follows ERPNext standard accounting practices. 100% dynamic, scalable, and multi-currency safe.

---

### Decision 3: Income Account Resolution for Services & Consultation Fees

- **Problem**: `resolveIncomeAccount(itemCode)` in `src/modules/billing/service.ts` had `const companySuffix = ' - NS'` hardcoded to build accounts like `4115 - In-Clinic Consultation Fees - NS`.
- **Options Evaluated**:
  1. *Dynamic Suffix Interpolation*: `accountPrefix + ' - ' + companyProfile.abbr`. (Viable, but fragile if account names differ).
  2. *Catalog Item Income Account First, then Group, then Company Default*:
     - Check if catalog item has `income_account` configured in ERPNext.
     - If not, check item group's default income account.
     - If not, use category-matched income account using `companyProfile.abbr` validated against existing accounts.
     - Fallback to `companyProfile.default_income_account`.
- **Decision**: **Option 2**.
- **Rationale**: Completely removes magic strings while ensuring every created invoice has a 100% valid income account recognized by ERPNext's validation engine.

---

### Decision 4: Ledger Query Isolation (Filtering Demo Data)

- **Problem**: The ERPNext instance contains demo data (`Nutrishift (Demo)` with invoices like `ACC-SINV-2026-00001` for *Grant Plastics Ltd*). The portal queried `/api/resource/Sales Invoice` without `company` filter, polluting the ledger with 328,000 EGP of fictitious demo revenue.
- **Options Evaluated**:
  1. *Delete demo company in ERPNext*: Risky if referenced by foreign keys.
  2. *Strict Company Filter in Queries*: Every financial query (`getSalesInvoicesList`, `getFinancialOverview`, `getPaymentEntriesList`, `getRealizedInvoices`) must append `['company', '=', activeCompany]`.
- **Decision**: **Option 2**.
- **Rationale**: Clean data isolation. Even in multi-company ERPNext deployments, each clinic branch only sees its own ledger and KPIs.

---

### Decision 5: Error Handling & Observability

- **Problem**: In `src/actions/admin.ts`, invoice and payment creation was wrapped in a silent `catch` that logged `console.warn` and returned `success: true` to the front desk.
- **Decision**: Per **Rule §1 (Fail Loud)**, invoice and payment failures during appointment payment collection must throw typed errors or return a structured error status (`invoiceFailed: true`, `error: string`) so that the receptionist is immediately notified that payment was recorded locally or that ERPNext needs attention, rather than silently pretending an invoice was generated.
