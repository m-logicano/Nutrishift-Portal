# Quickstart & Verification Guide: Doctor Accruals & Commission Engine

**Feature**: `007-doctor-accruals-commission`  
**Status**: Draft  
**Date**: 2026-11-02  

---

## 1. Prerequisites

- Active Node.js 20+ runtime with `pnpm`.
- Running local development environment (`pnpm dev`).
- Redis cache available (local Docker or configured `REDIS_URL`).
- Access to Nutrishift ERPNext backend (`ERPNEXT_BASE_URL`).

---

## 2. Automated Test Verification

Run targeted unit tests verifying domain calculations, commission rules, and refund reversals:

```bash
# 1. Run domain unit tests for commission calculations
pnpm test test/accruals-calculator.test.ts

# 2. Run repository & port integration tests
pnpm test test/commission-rules-repo.test.ts

# 3. Run full verification gate
pnpm lint && pnpm type-check && pnpm test
```

---

## 3. Manual Browser Verification Scenarios

### Scenario 1: Initial Route Navigation & Default Period Render
1. Sign in as administrative staff (`admin` or `receptionist`).
2. Navigate to `http://localhost:3000/admin/financial/accruals`.
3. **Verify**:
   - Executive KPI cards render immediately: Total Realized Collections, Total Doctor Accruals, Clinic Margin, and Average Split %.
   - Practitioner breakdown table renders all active practitioners with their completed visits, revenue generated, and earned commission.
   - Granular transaction audit ledger lists paid invoices with patient names, service names, and transparent doctor vs. clinic shares.

### Scenario 2: Dynamic Percentage vs. Fixed Fee Evaluation
1. Configure Doctor A with `defaultScheme: 'percentage', defaultRate: 60`.
2. Configure Doctor B with `defaultScheme: 'fixed_fee', defaultRate: 250`.
3. Record a 500 EGP payment for Doctor A -> Doctor share must be exactly 300 EGP, clinic margin 200 EGP.
4. Record a 500 EGP payment for Doctor B -> Doctor share must be exactly 250 EGP, clinic margin 250 EGP.

### Scenario 3: Refund Reversal Handling
1. Issue a 500 EGP refund/credit note for Doctor A's consultation.
2. Refresh `/admin/financial/accruals`.
3. **Verify**:
   - Return transaction is highlighted with negative or reversed badge.
   - Doctor A's net pending share drops by 300 EGP.
   - Clinic margin reflects the refund netting accurately.

### Scenario 4: Batch Disbursement Settlement
1. On Doctor A's row in the summary table, click **"Settle Period" (تسوية المستحقات)**.
2. In the modal, review the total pending amount, select payment account (`1210 - Banque Misr Operating Account`), and confirm.
3. **Verify**:
   - Action succeeds and reports the generated ERPNext `Payment Entry` voucher ID.
   - Doctor A's pending balance resets to 0.00 EGP, while settled balance increments.
