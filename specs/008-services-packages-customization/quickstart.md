# Quickstart Validation Guide: Services, Packages & Doctor Customizations

**Feature**: `008-services-packages-customization`  
**Target Environment**: Local Dev / Staging  
**Date**: 2026-11-03  

---

## Prerequisites

1. Active local environment with Redis and ERPNext mock/live instance:
   ```bash
   pnpm dev
   ```
2. Verify existing test baseline passes:
   ```bash
   pnpm test
   ```

---

## Scenario 1: Configure a Single Service with 0-min or Positive Duration

1. **Navigate to**: `http://localhost:3000/admin/catalog/services`
2. **Action**: Click "إضافة خدمة جديدة" (Add New Service).
3. **Fill form**:
   - Item Code: `SRV-INBODY-770`
   - Name: `فحص إنبودي 770 متقدم`
   - Service Type: `inbody_scan`
   - Rate: `150 EGP`
   - Duration: `10 min`
4. **Expected Outcome**:
   - Service appears in the table with badge `inbody_scan`, 150 EGP, 10 min.
   - Redis cache key `clinic:catalog:services` reflects the new service immediately.

---

## Scenario 2: Build a Composite Package with Multiple Included Services

1. **Navigate to**: `http://localhost:3000/admin/catalog/packages`
2. **Action**: Click "إنشاء باقة علاجية مجمعة" (Create Composite Package).
3. **Fill form**:
   - Package Code: `PKG-INTENSIVE-3M`
   - Name: `باقة الرعاية المكثفة - 3 شهور`
   - Validity: `90 days`
   - Add Item 1: `new_visit` (Qty: 1)
   - Add Item 2: `1st_revisit` (Qty: 5)
   - Add Item 3: `SRV-INBODY-770` (Qty: 3)
   - Pricing Mode: `discount_percentage` (15% discount)
4. **Expected Outcome**:
   - Total base price is calculated as $(1 \times 500) + (5 \times 350) + (3 \times 150) = 500 + 1750 + 450 = 2700 \text{ EGP}$.
   - Final discounted package price displays $2700 \times 0.85 = 2295 \text{ EGP}$.
   - Package saved and visible in the packages ledger.

---

## Scenario 3: Configure Doctor Customization & Service Matrix

1. **Navigate to**: `http://localhost:3000/admin/catalog/practitioners`
2. **Action**: Select Doctor `Dr. Nada Ahmed`.
3. **Allowed Services**: Use multi-select picker to select `new_visit`, `1st_revisit`, and `SRV-INBODY-770`.
4. **Rate & Duration Override**:
   - For `new_visit`: Set custom rate = `600 EGP`, custom duration = `40 min`.
5. **Save**: Click "حفظ تفضيلات الطبيب" (Save Doctor Preferences).
6. **Expected Outcome**:
   - Doctor customization state in `ClinicDefaults` is updated.
   - Any booking for Dr. Nada with `new_visit` now automatically quotes 600 EGP and 40 minutes instead of the clinic standard (500 EGP / 30 min).

---

## Scenario 4: Multi-Service Booking with Dynamic Slot Expansion

1. **Trigger Multi-Service Slot Query**:
   ```typescript
   // Query availability for Dr. Nada for:
   // 1. new_visit (Dr. Nada override = 40 min)
   // 2. SRV-INBODY-770 (10 min)
   // 3. SRV-MEAL-PLAN (0 min auxiliary)
   // Total Expected Duration = 40 + 10 + 0 = 50 min.
   ```
2. **Expected Slot Verification**:
   - Slot engine generates contiguous 50-minute booking intervals (e.g., `10:00 - 10:50`).
3. **Book Appointment**:
   - Submit booking.
   - System returns `MultiServicePriceSnapshot` with `total_duration_minutes: 50` and `total_amount_egp: 750 EGP` ($600 + 150 + 0$).
   - Immutable snapshot recorded.

---

## Scenario 5: End-to-End Test Suite Verification

Run the automated contract and unit tests:
```bash
pnpm test src/modules/catalog
```
Expected output: All unit tests for duration summation, doctor overrides, and package pricing calculations pass with 100% assertions.
