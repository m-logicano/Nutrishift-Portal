# Research: 032 - Appointment Overlap Resolution & Reception Financial UX

## 1. Investigation of ERPNext Error 417 (OverlapError)

### The Problem
When booking an appointment starting at `10:30` with custom duration 15 min for Dr. Mahmoud (where appointment `HLC-APP-2026-00032` is booked from `10:45` to `11:15`), ERPNext throws:
```
healthcare.healthcare.doctype.patient_appointment.patient_appointment.OverlapError: Not allowed, cannot overlap appointment <strong>HLC-APP-2026-00032</strong>
```

### Root Cause Analysis
1. In Frappe Healthcare (`patient_appointment.py`):
   ```python
   def validate(self):
       self.set_appointment_datetime()
       self.validate_overlaps()

   def set_appointment_datetime(self):
       if self.appointment_type:
           self.duration = frappe.db.get_value("Appointment Type", self.appointment_type, "default_duration")
       self.appointment_datetime = f"{self.appointment_date} {self.appointment_time}"
       self.appointment_end_datetime = add_to_date(self.appointment_datetime, minutes=self.duration)
   ```
2. When creating an appointment, `book-appointment.action.ts` sent:
   - `duration`: `15`
   - `appointment_type`: `'Nutrition Consultation'`
3. In ERPNext, the `Appointment Type` document named `'Nutrition Consultation'` has `default_duration: 30`.
4. When Frappe executes `set_appointment_datetime()`, it ignores the passed `duration: 15` and unconditionally overwrites `self.duration` with the `default_duration` of `self.appointment_type` (`30`).
5. As a result:
   - `appointment_datetime`: `2026-11-07 10:30:00`
   - `appointment_end_datetime`: `2026-11-07 11:00:00` (10:30 + 30 min)
6. Because `HLC-APP-2026-00032` begins at `10:45:00`, `10:30:00 - 11:00:00` overlaps with `10:45:00 - 11:15:00` by 15 minutes!
7. Frappe throws `OverlapError [417]`.

### Verification Test
We created an `Appointment Type` in ERPNext with `default_duration: 15` (`Nutrition Consultation 15m`).
When creating an appointment at `10:30` with this appointment type:
- `appointment_datetime`: `2026-11-07 10:30:00`
- `appointment_end_datetime`: `2026-11-07 10:45:00`
- Succeeded with 0 overlap errors!

### Recommended Solution
Implement `resolveAppointmentTypeForDuration(durationMinutes: number): Promise<string>` in `src/modules/appointments/infrastructure/appointment-type.repo.ts`:
- If `durationMinutes === 30`: returns `'Nutrition Consultation'`.
- If `durationMinutes !== 30`: resolves or auto-provisions an `Appointment Type` with name `Nutrition Consultation - ${durationMinutes}m` and `default_duration = durationMinutes`.
- Caches resolved appointment type names in memory/Redis to eliminate repeated API lookups.

---

## 2. Reception Booking Wizard UI Spacing & Ergonomics

### A. Invoice Summary Card ("ملخص الحجز والتأكيد الفوري")
- **Location**: `src/components/admin/QuickBookingForm.tsx` (around line 1184).
- **Issue**: The card lacked top and bottom outer margin (`my-0`), causing it to stick directly to the preceding slot/payment section and the submit button below.
- **Fix**: Apply `mt-8 mb-6` to outer wrapper; enhance header padding `pb-4 mb-3`.

### B. Financial Section Header Spacing
- **Location**: `src/components/admin/FinancialPaymentControl.tsx`.
- **Issue**: Labels like `توقيت التحصيل وحالة السداد:` (line 492) and `طريقة الدفع:` (line 570) only have `mb-3` or `mb-1`, feeling cramped against the button grids.
- **Fix**: Increase to `mb-4` or `mb-4.5` with crisp font weight and text color.

### C. Modern Discount Row Design
- **Location**: `src/components/admin/FinancialPaymentControl.tsx` (lines 430-466).
- **Issue**: Plain flat HTML buttons `px-2 py-0.5 text-xs rounded border` cramped on the right.
- **Fix**: Create a modern segmented tab bar with pill indicators, icons (`X`, `Percent`, `Coins`), subtle borders, soft active shadows, and `mb-4` bottom spacing.

### D. Payable Amount Badge Label & Prominence
- **Location**: `src/components/admin/FinancialPaymentControl.tsx` (line 647).
- **Issue**: Currently reads `قيمة الخدمة: {netAmount} ج.م` in a small 11px pill.
- **Fix**: Change copy to `المبلغ المطلوب دفعه: {netAmount} ج.م` and enlarge typography to `text-xs sm:text-sm font-extrabold px-3 py-1` with rich emerald background styling.
