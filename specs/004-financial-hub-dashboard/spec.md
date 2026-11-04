# Feature Specification: Financial Hub Multi-Tab Separation & Management Dashboard

**Feature Branch**: `004-financial-hub-dashboard`  
**Created**: 2026-11-02  
**Status**: Approved (Drafting Implementation)  
**Input**: Financial Hub tab separation into a multi-view sub-tab architecture (`/admin/financial?tab=...`), maintaining clean architecture, zero technical debt, and integration with ERPNext HMS data sources.

---

## User Scenarios & Testing

### User Story 1 - URL-Synchronized Multi-Tab Financial Navigation (Priority: P1)
As an administrative or financial manager, when accessing `/admin/financial`, I need a unified, clean sub-tab navigation bar providing access to all financial domains:
1. **Sales Invoices** (`invoices`)
2. **Payments Ledger** (`payments`)
3. **Refunds & Credit Notes** (`refunds`)
4. **Daily Shift Closeout** (`closeout`)
5. **Insurance Invoices** (`insurance`)
6. **Doctor Accruals** (`accruals`)

The active view must synchronize bidirectionally with the URL query parameter `?tab=<tab_name>`, allowing deep linking, browser back/forward navigation, and state preservation on page reload without flashing or resetting.

**Why this priority**:
Currently, `FinancialHubManager` maintains tab selection in localized React state without URL synchronization, and only supports two hardcoded views (`invoices` and `closeout`). Adding sub-views without URL persistence disrupts administrative workflows and bookmarking.

**Independent Test**:
1. Navigate to `/admin/financial?tab=payments`. Verify the Payments Ledger view renders immediately.
2. Click on the "Daily Shift Closeout" tab. Verify URL updates to `/admin/financial?tab=closeout` without full page reload.
3. Reload page. Verify the Closeout view remains active.
4. Hit browser back button. Verify active tab switches back to Payments Ledger.

**Acceptance Scenarios**:
1. **Given** a user navigates to `/admin/financial`, **When** no `tab` parameter is present, **Then** the view defaults to `invoices` and displays the Sales Invoices tab.
2. **Given** a user navigates with an unrecognized `tab` parameter (e.g. `?tab=invalid`), **Then** system defaults safely to `invoices` without crashing.
3. **Given** the sub-tab bar is rendered, **When** switching tabs, **Then** all tab labels and counts are rendered using centralized i18n dictionaries (`src/lib/i18n/dictionaries.ts`).

---

### User Story 2 - Sub-Navigation in Sidebar and Mobile Drawer (Priority: P2)
As an administrator browsing the admin portal, I need the Admin Sidebar and Mobile Navigation Drawer to show the Financial section with an expandable hierarchy or direct sub-links to the 6 primary financial views.

**Why this priority**:
Allows immediate 1-click access to specific views (such as the Shift Closeout or Payments Ledger) from anywhere in the admin application.

**Acceptance Scenarios**:
1. **Given** the sidebar is rendered on desktop, **When** reviewing the Financial section, **Then** users can navigate directly to financial sub-tabs.
2. **Given** mobile drawer navigation, **When** expanded, **Then** financial sub-views are accessible with appropriate touch targets.

---

### User Story 3 - Payments Ledger View (Priority: P1)
As an accountant or receptionist, I need a dedicated **Payments Ledger** (`payments`) tab that displays submitted ERPNext `Payment Entry` documents with filtering by date range, payment mode (Cash, Card, InstaPay, Vodafone Cash), and search by voucher/patient name.

**Why this priority**:
Currently, payment entries are only aggregated in shift closeout and overview cards; there is no searchable, dedicated ledger of individual payment receipts in the portal.

**Acceptance Scenarios**:
1. **Given** the Payments Ledger tab is open, **When** records are retrieved, **Then** the table displays Voucher Number, Posting Date, Patient/Party Name, Mode of Payment, Amount (EGP), and Reference Appointment/Invoice.
2. **Given** a search query or filter is entered, **When** applied, **Then** results filter dynamically.

---

### User Story 4 - Refunds & Credit Notes View (Priority: P2)
As an accountant, I need a dedicated **Refunds** (`refunds`) tab showing all Return Sales Invoices (`is_return=1`) and credit notes, with direct integration to the existing `IssueRefundDialog`.

**Why this priority**:
Refunds are critical financial operations. Surfacing them in a dedicated view prevents accidental omissions during end-of-month reconciliations.

**Acceptance Scenarios**:
1. **Given** the Refunds tab is open, **When** rendered, **Then** all credit note invoices (`is_return=1`) are listed with original invoice reference, refund reason, date, and refunded amount.
2. **Given** the user clicks "Issue Refund", **When** confirmed, **Then** the modal triggers `issueRefundAction` and refreshes the ledger.

---

### User Story 5 - Insurance Invoices View (Priority: P2)
As a billing clerk, I need an **Insurance** (`insurance`) tab displaying all invoices flagged with insurance coverage (`custom_insurance_company` is present), displaying policy numbers, coverage plans, and payment status.

**Why this priority**:
Front-desk staff needs to distinguish self-pay invoices from corporate/insurer-backed invoices to prepare settlement files.

**Acceptance Scenarios**:
1. **Given** invoices with `custom_insurance_company` set, **When** navigating to `tab=insurance`, **Then** the table lists these invoices with insurance company, policy number, claim amounts, and patient details.

---

### User Story 6 - Doctor Accruals Placeholder & Roadmap (Priority: P3)
As an administrator, when selecting the **Doctor Accruals** (`accruals`) tab, I need a clear, professional placeholder informing of upcoming commission and doctor payout tracking (Phase 2), without breaking navigation or throwing missing data errors.

**Why this priority**:
Doctor compensation per appointment requires custom ERPNext doctypes/fields which are not yet provisioned. A structured placeholder prevents technical debt and provides a clear extension point.

---

## Non-Negotiable Architecture Constraints

1. **No Split-Brain Architecture**: Follow established pattern:
   - Views: `src/components/admin/financial/tabs/*.tsx`
   - Data Layer: `src/modules/admin/financial-*.ts`
   - Actions: `src/actions/financial.ts`
   - Types: `src/modules/admin/financial-types.ts`
2. **No Hardcoded Magic Strings**: Tab identifiers, defaults, and endpoints must be exported constants in `src/modules/admin/financial-types.ts`.
3. **No Silent Fallbacks**: Network or ERPNext errors in data loading must set a visible alert and log with `console.error`. No re-throwing inside client event handlers.
4. **Internationalization**: All user-facing Arabic and English copy must live in `src/lib/i18n/dictionaries.ts` under the `financial` dictionary namespace.
5. **Clean Code**: Strict TypeScript typing (no `any`), modular single-responsibility components, functions under 20 lines where feasible.
