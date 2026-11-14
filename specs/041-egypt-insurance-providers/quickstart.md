# Quickstart: Egyptian Medical Insurance Expansion Validation Guide

**Feature**: `041-egypt-insurance-providers`  
**Date**: 2026-11-08  
**Status**: Ready

---

## 1. Prerequisites

- Node.js 20+ / pnpm installed.
- Repository root: `c:\wamp64\www\Nutrishift-Portal`.
- Dependencies installed (`pnpm install`).

---

## 2. Automated Test Scenarios

### Scenario 1: Verify New Payors & TPA Coverage in Unit Tests
Run the dedicated insurance payor test suite to confirm GlobeMed, Unicare, MedRight, Care Plus, Inaya, Medmark, and other insurers are correctly registered.

```bash
pnpm test test/insurance-payors.test.ts
```

**Expected Outcome**:
- `SYSTEM_INSURANCE_PAYORS` contains all expanded payors (> 25 total).
- GlobeMed has 5 plans mapped to VIP, Gold, Silver, Standard.
- Unicare has 5 plans mapped to VIP, Gold, Silver, Standard.
- MedRight has 5 plans mapped to VIP, Gold, Silver, Standard, Basic.
- `getInsurancePayorNames()` returns all names.
- `getPlansForPayor('جلوب ميد مصر (GlobeMed Egypt)')` returns GlobeMed's plans.
- Case/whitespace tolerance checks pass (`'  globemed egypt  '` resolves correctly).

### Scenario 2: Quick Patient Intake & Modal UI Layout Test
Verify that patient creation and intake modals render the expanded list and properly dynamically update the plans dropdown upon payor selection.

```bash
pnpm test test/quick-patient-modal-ui-layout.test.ts
pnpm test test/quick-patient-intake-fresh.test.ts
```

**Expected Outcome**:
- Payor select list mounts without React rendering or key collisions.
- Selecting GlobeMed, Unicare, or MedRight immediately loads their respective plans.

### Scenario 3: Financial Payment & Billing Calculation
Verify that booking an appointment with an insurance policy under GlobeMed, Unicare, or MedRight sets payment status to `'Insurance'` (or `'Paid'` if copay is zero) and stores the company name.

```bash
pnpm test src/modules/billing/__tests__/
```

**Expected Outcome**:
- All financial calculation and accounting tests pass.

---

## 3. Full Verification Gate

Before considering any task complete, execute the non-negotiable verification gate:

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected Outcome**:
- Zero ESLint errors or warnings.
- Zero TypeScript type check errors (`tsc --noEmit`).
- All Jest/Vitest unit tests pass.
- Next.js production build succeeds cleanly.
