# Quickstart & Verification Guide: Doctor Service Customization & Booking Integration

**Feature**: `029-doctor-service-customization-booking-integration`  
**Date**: 2026-11-06  

---

## 1. Prerequisites & Setup

Ensure local environment has Redis and dependencies installed:
```bash
pnpm install
```

---

## 2. Automated Test Verification

Run targeted unit and integration tests:
```bash
# Run multi-service and customization tests
pnpm vitest test/modules/catalog/practitioner-customization-resolver.test.ts

# Run reception booking and slot generation tests
pnpm vitest test/admin-reception-booking.test.ts test/modules/appointments/get-available-slots.test.ts
```

---

## 3. Manual Scenario Walkthrough

### Scenario A: Verify Service Filtering for Doctor Mahmoud
1. Navigate to `/admin/catalog/practitioners`.
2. Select "د. محمود مصطفى".
3. Under "الخدمات المتاحة لهذا الطبيب", select only "كشف عيادة جديد" (`new_visit`). Set custom duration to 15 minutes. Save preferences.
4. Navigate to `/admin/appointments` (Reception Desk).
5. In the "حجز سريع" (Quick Booking) form, select "د. محمود مصطفى".
6. **Expected Outcome**:
   - The catalog only displays "كشف عيادة جديد" (`new_visit`).
   - The card displays "15 دقيقة" and a doctor customization badge.
   - The appointment duration calculates 15 minutes.
   - The slot picker renders slots in 15-minute increments.

### Scenario B: Verify Quick Appointment Dialog
1. In `/admin/appointments`, click "حجز موعد جديد" from the directory tab.
2. Select "د. محمود مصطفى".
3. **Expected Outcome**:
   - The service catalog inside the dialog filters to Dr. Mahmoud's allowed services and applies custom duration/rate.
