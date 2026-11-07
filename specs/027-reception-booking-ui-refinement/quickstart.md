# Quickstart: Reception Desk & Quick Booking UI Refinement

**Feature**: `027-reception-booking-ui-refinement`  
**Date**: 2026-11-06  

---

## Prerequisites

- Next.js development server running on port 3001:
  ```bash
  pnpm dev
  ```
- Browser opened at: `http://localhost:3001/admin/appointments?tab=booking`

---

## Validation Scenarios

### Scenario 1: Verify Header De-cluttering
1. Navigate to `http://localhost:3001/admin/appointments?tab=booking`.
2. Inspect the Appointments Desk main header (`h1` "المواعيد و الحجوزات"):
   - Confirm description `"متابعة حضور ومواعيد النهاردة، والبحث، وحجز المواعيد الفورية لفرع NutriShift Main Clinic"` is absent.
   - Confirm title and icon are neatly vertically centered.
3. Inspect the Quick Booking Card header (`CardTitle` "حجز موعد جديد في العيادة"):
   - Confirm description `"تسجيل حضور فوري أو كشوفات أولى أو استشارات لفرع NutriShift Main Clinic"` is absent.
   - Confirm title and duration badge are neatly vertically aligned.

### Scenario 2: Multi-Service Add-ons Accordion & 2-Column Discovery
1. On the booking form, scroll to Step 2 (Doctor & Service).
2. Observe the Add-ons section:
   - Verify it renders as a collapsible accordion with a prominent header.
   - Verify it is **closed by default**.
   - Verify the header displays `"إضافة خدمات إضافية أو مساعدة (Add-ons)"` and selected badge counter.
3. Click the header to expand the accordion:
   - Verify 2-column layout expands smoothly.
   - Verify **Column 1** has:
     - Search bar (`بحث في الخدمات الإضافية...`). Type a keyword (e.g., `"استشارة"` or `"باقة"`) and confirm real-time filtering.
     - Category filter buttons (الكل / كشوفات / متابعات / باقات). Click a filter and confirm catalog responds.
     - Checkable list of available add-ons.
   - Verify **Column 2** has:
     - Dedicated card for Selected Add-ons.
     - When empty: Displays informative placeholder `"لم يتم تحديد خدمات إضافية بعد"`.
     - When an item is selected from Column 1: Appears instantly in Column 2 with price, duration, and an `✕` remove button.
     - Clicking `✕` removes the item and unchecks it from Column 1.
     - Header badge updates to reflect count, duration (+X د), and price (+Y ج.م).

### Scenario 3: Financial Payment Quick Presets & Row Alignment
1. Select a primary service with a standard rate (e.g., 300 EGP) and a patient/doctor.
2. Scroll to Step 4 (Financial & Payment Control).
3. Observe the payment amount section:
   - Confirm five preset buttons exist:
     - `كامل المبلغ (300 ج.م)` (100%)
     - `75% (225 ج.م)`
     - `النصف (150 ج.م)` (50%)
     - `25% (75 ج.م)`
     - `تصفير (0 ج.م)` (0%)
   - Confirm presets are placed horizontally in the same row before/with the stepper amount input.
   - Click each preset and verify the input updates accurately:
     - Clicking `75%` sets input to 225 EGP.
     - Clicking `25%` sets input to 75 EGP.
     - Clicking `النصف` sets input to 150 EGP.
     - Clicking `كامل المبلغ` sets input to 300 EGP.
     - Clicking `تصفير` sets input to 0 EGP.

### Scenario 4: Quality Gate Verification
Run automated tests and type checking:
```bash
pnpm type-check
pnpm test
```
