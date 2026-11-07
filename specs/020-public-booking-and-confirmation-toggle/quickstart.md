# Quickstart & Verification Guide: Confirmation Toggle & Public Online Booking

**Feature**: `020-public-booking-and-confirmation-toggle`  
**Status**: Ready  

---

## 1. Scenario Verification Scenarios

### Scenario 1: Receptionist Booking with Confirmation Enabled (Default)
1. In `/admin/appointments`, open **Quick Appointment Dialog** or navigate to **حجز موعد جديد** (`QuickBookingForm`).
2. Verify the toggle switch `تأكيد الموعد فوراً (Confirmed)` is present and **checked/enabled by default**.
3. Select patient, doctor, service, date, and slot `10:00`.
4. Click **تأكيد وتسجيل الحجز**.
5. Inspect the slot grid:
   - Slot `10:00` renders as `reserved` in **Soft Red (`#fce8e6`)**.
   - Hover popover shows badge `✓ مؤكد`.

### Scenario 2: Receptionist Booking with Confirmation Disabled (Tentative)
1. In `QuickBookingForm`, select a different slot `10:30`.
2. Flip the confirmation toggle switch to **OFF (Disabled)**.
3. Submit the booking.
4. Inspect the slot grid:
   - Slot `10:30` renders as `pending` in **Soft Yellow (`#fef7e0`)**.
   - Hover popover shows badge `⏳ قيد التأكيد` and notice `هذا الوقت يحتوي على حجز قيد التأكيد ولم يكتمل بعد`.

### Scenario 3: Public Online Booking Flow (`/book`)
1. Open an incognito / private browser window (unauthenticated).
2. Navigate to `http://localhost:3000/book`.
3. Verify the page loads directly without redirecting to `/login`.
4. **Step 1**: Choose Doctor (Dr. Mahmoud Mostafa).
5. **Step 2**: Choose Service (e.g. "جلسة استشارة تغذية سريرية شاملة - 45 دقيقة").
6. **Step 3**: Choose Date and select an available slot (e.g. `11:00`).
   - Verify doctor working hours banner and capacity counter are displayed.
   - Verify selected slot is held for 120 seconds.
7. **Step 4**: Enter patient information:
   - Full Name: `منى عبد العزيز`
   - Egyptian Phone: `01098765432`
   - Gender: `Female`
8. Click **تأكيد طلب الحجز**.
9. Verify the confirmation screen appears with:
   - Queue token number (`#...`)
   - Appointment date & time
   - Clarification message in Arabic: `"تم استلام طلب حجزك بنجاح وقيد المراجعة والتأكيد"`

### Scenario 4: Receptionist Verification of Public Booking
1. Return to the admin session at `/admin/appointments`.
2. Inspect the appointments directory table:
   - The online booking for `منى عبد العزيز` appears with status `مجدول` and confirmation status `قيد التأكيد ⏳`.
   - The receptionist can click the status button to confirm, check-in, or admit the patient.

---

## 2. Automated Test Commands

```bash
# Run unit tests for public booking action and confirmation toggle
pnpm test test/modules/appointments/

# Run type check and lint
pnpm type-check
pnpm lint

# Run full build check
pnpm build
```
