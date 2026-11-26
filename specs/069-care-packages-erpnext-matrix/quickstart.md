# Quickstart & Verification Guide: Dynamic Care Packages Pricing Matrix

**Branch**: `069-care-packages-erpnext-matrix` | **Date**: 2026-11-15

This document outlines the runnable validation scenarios to prove that the dynamic ERPNext care packages pricing matrix, multi-duration selector, and checkout flows work end-to-end.

---

## Prerequisites

1. Active ERPNext instance reachable at `https://erpn.nutri-shift.com` with API credentials configured in `.env.local`.
2. Packages populated in ERPNext with `page_content.pricing_matrix`.
3. Node.js 20+ and pnpm installed.

---

## Scenario 1: Verify ERPNext Master Data Synchronization

### Command:
```bash
npx vitest run src/lib/erpnext/__tests__/care-packages.test.ts
```

### Expected Outcome:
- All 4 canonical packages (`prod_VGuLgXBRxzwktA`, `prod_VGuLgsySQx2YWO`, `prod_VGuLKzWMT9TVVE`, `prod_VGuLP2wWqCwfU4`) are returned.
- 1-month rates in EGP are exactly 598, 1,132, 1,798, and 4,132.
- 1-month rates in SAR are exactly 198, 332, 398, and 998.
- 1-month rates in AED are exactly 132, 266, 398, and 998.
- 1-month rates in USD are exactly 33, 66, 100, and 266.
- All multi-month duration pricing breakdowns (3m, 6m, 12m) are correctly computed.

---

## Scenario 2: Verify Multi-Duration Selector UI in Portal

1. Log in to the Patient Portal at `/` or navigate to the Care Packages section.
2. Locate the pill selector with options:
   - **شهر واحد**
   - **3 شهور**
   - **6 شهور (توفير إضافي)**
   - **12 شهر (أفضل قيمة)**
3. Select **3 شهور**:
   - Verify Basic package updates to `899 ج.م` with `حوالي 299 ج.م / شهر`.
   - Verify Comprehensive package updates to `1,699 ج.م` with `حوالي 566 ج.م / شهر` and discount pill showing `50% OFF` (or `خصم 50%`).
   - Verify strike-through original rate shows `3,396 ج.م` (1132 × 3).
4. Select **6 شهور**:
   - Verify `توفير إضافي` badge appears on the selector.
   - Verify rates update accordingly.
5. Select **12 شهر**:
   - Verify `أفضل قيمة` badge appears on the selector.
   - Verify rates update accordingly.

---

## Scenario 3: Verify Currency Switching

1. Click on **ر.س (SAR)**:
   - Verify currency updates across all cards without reloading the page.
   - For Comprehensive at 1 month, verify price displays `332 ر.س`.
   - For Comprehensive at 3 months, verify price displays `499 ر.س` with `حوالي 166 ر.س / شهر`.
2. Click on **$ (USD)**:
   - For Comprehensive at 1 month, verify price displays `$66`.
   - For Comprehensive at 3 months, verify price displays `$99` with `حوالي $33 / شهر`.

---

## Scenario 4: Verify Checkout & Payment Trigger

1. Select **EGP** and choose **باقة الرعاية الشاملة 🌟 (3 شهور)**.
2. Click **اشترك في الباقة**:
   - Verify the `ManualPaymentModal` opens.
   - Verify the modal displays InstaPay account `nutrishift@instapay` and Vodafone Cash `01000000000` with working copy buttons.
   - Verify the amount indicates `1,699 ج.م` for 3 months.
   - Click "تأكيد عبر واتساب" and verify the opened WhatsApp link includes the pre-filled message:
     `الباقة : باقة الرعاية الشاملة 🌟`
     `مدة الاشتراك : 3 شهور`
     `التكلفة : 1699 جنيه مصري`

---

## Full Verification Gate

Before declaring work complete:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All must exit 0 with zero warnings or errors.
