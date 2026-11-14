# Quickstart & Verification Guide: Appointments Booking Tab Localization

**Feature**: `045-booking-tab-localization`
**Date**: 2026-11-10

---

## Prerequisites

1. Dev server running on `http://localhost:3001` (or local test harness).
2. Staff session authenticated with `admin` or `receptionist` role.

---

## Automated Verification

Execute automated unit tests for localization dictionaries and quick-booking components:

```bash
# 1. Run type check to ensure all dictionary interfaces and component props are strictly typed
pnpm type-check

# 2. Run vitest for quick booking and appointments components
pnpm test test/components/admin/quick-booking-doctor-customization.test.tsx

# 3. Full project verification gate (required before marking complete)
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

---

## Manual Verification Scenarios

### Scenario 1: English Locale (`locale=en`)
1. Open `http://localhost:3001/admin/appointments?tab=booking&locale=en` in the browser.
2. Verify top desk header:
   - "Quick Appointment" action button with plus icon.
   - Tabs: "Appointments Schedule", "Calendar & Capacity", "Book New Appointment".
3. Verify QuickBookingForm:
   - Badge at top: `Total Duration: 30 mins`.
   - Step 1: `Patient Selection`, `Search by phone number, name, or PAT code`.
   - Step 2: `Practitioner & Requested Service`, `Practitioner / Consultant *`, `Clinical Service Type *` or `Primary Clinical Service *`.
   - Add-on accordion: Click to open. Check `Available Add-on Services`, search placeholder, `Clear all`, `Selected Add-on Services`.
   - Add an add-on: check badge says `Add-on`, duration in `mins`, fee in `+X EGP`, delete button tooltip `Remove this add-on service`.
   - Summary footer: `Total Add-ons:`, `+X mins duration`, `+Y EGP fees`.
4. Verify FinancialPaymentControl:
   - Timing decision: `Pay Immediately`, `Collect Later (Desk)`, `Health Insurance`, `Complimentary (Follow-up)`.
   - Payment modes: `Cash`, `Card / POS`, `InstaPay`, `Vodafone Cash`, `Bank Transfer`, `Medical Insurance`.
   - Currency: `EGP`.
   - Reference field: `Receipt No. / Transaction Ref (Optional)`.
5. Verify Summary Card:
   - Date and time slot: ends with `(30 m)` or `(30 mins)`.
   - If package applied: `(Covered by package)`.
6. Submit button:
   - Verify label `Confirm & Register Appointment` and pending spinner text `Confirming appointment booking...`.

### Scenario 2: Egyptian Arabic Locale (`locale=eg`)
1. Open `http://localhost:3001/admin/appointments?tab=booking&locale=eg`.
2. Verify all text displays naturally in Egyptian Arabic:
   - "حجز موعد سريع", "التقويم وسعة الأطباء", "حجز ميعاد جديد".
   - "إجمالي المدة: 30 دقيقة".
   - Currency `ج.م`.
