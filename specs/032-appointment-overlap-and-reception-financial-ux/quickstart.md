# Quickstart: 032 - Appointment Overlap Resolution & Reception Financial UX

## 1. Quick Verification Steps

### Step 1: Verify 15-Minute Custom Duration Booking Without Overlap
1. Open the Reception Desk booking console: `http://localhost:3001/admin/appointments?tab=booking`.
2. Select Doctor **"د. محمود مصطفى"** (who is configured with 15-minute new visits).
3. Select Date where an existing appointment exists at `10:45` (e.g. `2026-11-07`).
4. Select the `10:30 ص` slot (15 mins from 10:30 to 10:45).
5. Select a patient and proceed to book.
6. **Expected Outcome**: The appointment is booked successfully. No ERPNext 417 OverlapError is triggered. ERPNext records the appointment with start time `10:30:00` and end time `10:45:00`.

### Step 2: Verify UI Spacing & Ergonomics
1. Inspect the "ملخص الحجز والتأكيد الفوري" summary card:
   - Check that it has generous top and bottom spacing separating it from other sections.
2. Inspect the "المعاملات المالية و التحصيل" box:
   - Check the label "توقيت التحصيل وحالة السداد:" — verify clean bottom margin.
   - Check the discount row "تطبيق خصم أو منحة:" — verify modern segmented design with comfortable spacing.
   - Check the net amount badge — verify it reads **"المبلغ المطلوب دفعه: {amount} ج.م"** and is clearly legible with prominent styling.
