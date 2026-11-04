# Quickstart & Verification Guide: Financial Hub Nested Routes

**Feature**: `005-financial-hub-nested-routes`  
**Date**: 2026-11-02  

---

## Prerequisites

- Local WAMP/ERPNext services reachable or mock fallback active.
- Node.js 20+ and `pnpm`.

---

## Verification Scenarios

### Scenario 1: Sub-Route Direct Navigation & Overfetch Elimination
1. Navigate directly to `http://localhost:3000/admin/financial/payments`.
2. Inspect server logs.
3. **Verify**: Only `getPaymentEntriesList` is executed. Neither `getSalesInvoicesList` nor `getDailyShiftSummary` is called.
4. **Verify**: The browser receives clean HTML with pre-rendered payment entries; no client `useEffect` layout shift occurs.

### Scenario 2: Multi-Window Side-by-Side Verification
1. Open `http://localhost:3000/admin/financial/invoices` in Browser Window 1.
2. Middle-click "سجل المقبوضات" in the sub-nav to open `http://localhost:3000/admin/financial/payments` in Browser Window 2.
3. Place both windows side-by-side.
4. **Verify**: Both windows retain their distinct route states, search queries, and scroll positions without cross-contamination.

### Scenario 3: Backward-Compatible Root Redirect
1. Navigate to `http://localhost:3000/admin/financial`.
2. **Verify**: The router immediately issues an HTTP redirect (307/308) to `/admin/financial/invoices`.

### Scenario 4: Shared Action Modals
1. On `/admin/financial/payments`, click "تحصيل سريع / سداد".
2. **Verify**: `RecordPaymentDialog` opens smoothly.
3. Submit a payment.
4. **Verify**: `ReceiptPrintModal` displays receipt details, and the payment ledger updates upon close.

---

## Automated Test Gate

Execute:
```bash
npx tsc --noEmit
pnpm test --run
pnpm build
```
All three commands must exit with code `0`.
