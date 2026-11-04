# Feature Specification: Dynamic Financial Accounting & Appointment Invoicing

**Feature ID**: `009-dynamic-financial-invoicing`  
**Status**: Draft / Proposed  
**Date**: 2026-11-04  

---

## 1. Context & Problem Statement

Currently, the financial and billing ledger in Nutrishift Portal suffers from two critical architectural defects:

1. **Hardcoded Accounting Constants & Company Mismatch**:
   - In `src/modules/billing/service.ts`, the company suffix was hardcoded as `const companySuffix = ' - NS'`.
   - In `src/actions/admin.ts`, `Sales Invoice` and `Payment Entry` creation payloads omitted the `company` parameter, defaulting in ERPNext to the instance's default demo company (`Nutrishift (Demo)` with suffix `- NSD`).
   - This caused ERPNext to reject invoice creation with `ValidationError: Row 1: The Income Account 4115 - In-Clinic Consultation Fees - NS does not belong to the company Nutrishift (Demo)`.
   - These errors were caught silently (`try ... catch { console.warn(...) }`), violating the **Fail Loud** rule and preventing any invoices or payment entries from being created in ERPNext.

2. **Unfiltered Multi-Company Ledger Queries**:
   - In `src/modules/admin/financial.ts` and `src/modules/admin/financial-payments.ts`, ERPNext queries fetched all submitted documents without filtering by company.
   - Consequently, the UI at `/admin/financial/invoices` displayed 5 old ERPNext demo company invoices (*Grant Plastics Ltd*, *West View Software Ltd*, *Palmer Productions Ltd*) totaling 328,000 EGP, while actual patient appointments had zero visible invoices.

3. **Missing Invoicing for Reserved Appointments & Services**:
   - Reserving an appointment (`Patient Appointment`) does not automatically generate a `Sales Invoice` in ERPNext Healthcare.
   - If an appointment is reserved without immediate full payment (e.g. *Pay at Clinic* / *Unpaid*), no invoice exists in the ledger.

---

## 2. Goals & Success Criteria

1. **Zero Hardcoded Values**:
   - Eliminate all magic strings (`'Nutrishift'`, `' - NS'`, `'1110 - Cash - NS'`, `'Main - NS'`) from services and actions.
   - Move all defaults to `src/config/erpnext.ts` and resolve company parameters dynamically from the ERPNext `Company` and `Mode of Payment` configuration cached in Redis.

2. **Dynamic Company & Account Resolution**:
   - Dynamically resolve the active company, its abbreviation, default currency, default cost center, and default income/receivable/cash accounts.
   - Dynamically resolve the `paid_to` account for any payment mode (Cash, Card, InstaPay, Vodafone Cash) using ERPNext's `Mode of Payment Account` records for the active company.

3. **Deterministic Appointment Invoicing & Payment Collection**:
   - Tag all new appointments with the active company.
   - When payment is collected, create a valid submitted `Sales Invoice` and linked `Payment Entry` in ERPNext with 100% dynamic accounts and cost centers.
   - Fail loud with typed errors if ERPNext rejects the document.
   - Update `ref_sales_invoice` and `invoiced = 1` on the `Patient Appointment` document.

4. **Clean Ledger Isolation**:
   - All financial ledger queries (`/admin/financial/invoices`, `/admin/financial/payments`, `/admin/financial/accruals`) filter strictly by the active company, eliminating demo company data from the UI.

5. **Retroactive Invoicing for Existing Appointments**:
   - Provide a Server Action to generate invoices for existing unbilled appointments (`HLC-APP-2026-00001` through `HLC-APP-2026-00019`).

---

## 3. User Stories & Acceptance Criteria

### User Story 1: Dynamic Company Accounting Configuration
As a system administrator, I want company and accounting details to resolve dynamically based on the clinic's active company configuration, so that no code modifications are needed when companies or accounts change.
- **AC 1.1**: `src/config/erpnext.ts` provides the centralized configuration for ERPNext company defaults, reading `process.env.ERPNEXT_DEFAULT_COMPANY` with fallback to clinic settings.
- **AC 1.2**: A typed gateway `CompanyAccountingGateway` fetches and caches company accounting metadata (abbr, currency, default accounts, cost center) in Redis with a 1-hour TTL.
- **AC 1.3**: `resolveIncomeAccount` and `resolvePaymentAccount` accept dynamic company metadata and return valid account names matching ERPNext's chart of accounts without hardcoded suffixes.

### User Story 2: Proper Invoice Generation on Payment Collection
As a receptionist or accountant, when I collect payment for an appointment, I want a real `Sales Invoice` and `Payment Entry` created in ERPNext, so that the transaction is officially recorded.
- **AC 2.1**: The `Sales Invoice` document is posted with the dynamic `company`, `cost_center`, customer, and matching income account.
- **AC 2.2**: The `Payment Entry` document is posted with the dynamic `company`, `paid_to` account, and exchange rate, linked to the `Sales Invoice`.
- **AC 2.3**: If ERPNext returns a validation error, the action fails loudly with a descriptive error message.
- **AC 2.4**: The `Patient Appointment` document is updated with `ref_sales_invoice` and `invoiced = 1`.

### User Story 3: Clean Clinic Ledger
As a clinic manager, when I open `/admin/financial/invoices` or `/admin/financial/payments`, I want to see only my clinic's invoices and revenue, without any ERPNext demo records.
- **AC 3.1**: Queries in `getSalesInvoicesList`, `getFinancialOverview`, and `getPaymentEntriesList` filter by `company = activeCompany`.
- **AC 3.2**: Demo records from `Nutrishift (Demo)` do not appear in table rows or KPI summary cards.
- **AC 3.3**: Real appointment invoices appear in the table with correct status (Paid, Unpaid, Partially Paid).
