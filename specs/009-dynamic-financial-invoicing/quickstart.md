# Phase 1 Quickstart Validation Guide

**Feature**: `009-dynamic-financial-invoicing`  
**Date**: 2026-11-04  

---

## 1. Prerequisites

- Development server running on `http://localhost:3001` (`pnpm dev`)
- Redis service running (`localhost:6379`)
- ERPNext backend accessible (`https://erpn.nutri-shift.com`)
- Valid staff login (Administrator or Receptionist role)

---

## 2. Validation Scenarios

### Scenario 1: Verify Dynamic Company Resolution
**Purpose**: Ensure the active company profile is dynamically resolved from ERPNext and cached in Redis with zero hardcoded strings.

```bash
# Test command via Vitest or one-off verification script:
pnpm test src/modules/billing/__tests__/company-accounting.test.ts
```
**Expected Outcome**:
- Profile resolves `companyName: "Nutrishift"`, `abbr: "NS"`.
- `paymentModeAccounts` contains mappings for Cash, Credit Card, InstaPay.
- No hardcoded string ` - NS` appears in runtime logs.

---

### Scenario 2: Collect Payment for an Appointment with Real Invoice
**Purpose**: Verify that booking or collecting payment for an appointment creates a valid `Sales Invoice` and `Payment Entry` in ERPNext without throwing `417 Expectation Failed`.

**Steps**:
1. Open front desk at `http://localhost:3001/admin/appointments`
2. Book a quick appointment for an active patient (e.g. Mariam Hassan) with 100 EGP Cash fee.
3. Observe confirmation dialog:
   - Queue token issued.
   - Financial receipt generated.
4. Check ERPNext response:
   - A `Sales Invoice` with naming series `ACC-SINV-YYYY-XXXXX` is created with `company = "Nutrishift"`.
   - The invoice status is `Paid`.
   - The `Patient Appointment` doc has `invoiced = 1` and `ref_sales_invoice` set.

---

### Scenario 3: Verify Financial Ledger Clean Isolation
**Purpose**: Verify that demo data (`Grant Plastics Ltd`, `West View Software Ltd`) is completely excluded from `/admin/financial/invoices`.

**Steps**:
1. Navigate to `http://localhost:3001/admin/financial/invoices` in browser.
2. Inspect table rows:
   - Only invoices belonging to company `Nutrishift` are rendered.
   - Demo company invoices (`Nutrishift (Demo)`) are absent.
3. Inspect KPI Cards:
   - "مبيعات الشهر الحالي (MTD)" reflects real clinic collections only (not 328,000 EGP).
   - "فواتير قيد التحصيل" reflects actual clinic receivables.

---

### Scenario 4: Retroactive Invoicing for Past Appointments
**Purpose**: Generate official Sales Invoices for past unbilled appointments (`HLC-APP-2026-00001` through `HLC-APP-2026-00019`).

**Steps**:
1. Run retroactive backfill action:
```bash
# Verify unbilled appointments can be invoiced via Server Action
```
2. Verify that invoiced appointments now appear in the Invoices Ledger (`/admin/financial/invoices`).
