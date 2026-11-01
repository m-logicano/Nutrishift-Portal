# Quickstart Validation Guide: Integrated Financial Controls

**Feature**: Integrated Financial Controls Across Appointments Creation, Appointment Directory, and Queue Patient Card  
**Branch**: `002-financial-tab`  
**Date**: 2026-11-01  

---

## Prerequisites

1. Local dev server running:
   ```bash
   npm run dev
   ```
2. Logged in as receptionist or admin at `http://localhost:3000/admin/appointments`.
3. Test patient available in directory (e.g. "سارة أحمد" or create a walk-in patient).

---

## Scenario 1: Book Appointment with 10% Discount and Immediate Cash Payment

### Steps:
1. Navigate to `/admin/appointments` (Reception Desk).
2. Select a patient using the Patient Search Combobox.
3. Select practitioner and consultation service (e.g., standard fee `500 EGP`).
4. In the **Financial Controls** subform:
   - Select discount: `10%` (calculated discount = `50 EGP`, net amount = `450 EGP`).
   - Select payment status: `مدفوع بالكامل (Paid)`.
   - Select payment method: `نقدي (Cash)`.
   - Amount paid pre-fills as `450 EGP`.
5. Select an available time slot and click "حجز الموعد الآن".

### Expected Outcome:
- Appointment is created successfully.
- `BookingSuccessView` appears showing the complete financial receipt:
  - Base Fee: `500 EGP`
  - Discount: `-50 EGP (10%)`
  - Net Amount: `450 EGP`
  - Paid: `450 EGP (Cash)`
  - Remaining Balance: `0 EGP`
- ERPNext records a submitted Payment Entry (`docstatus=1`) linked to the generated Sales Invoice.

---

## Scenario 2: Book Appointment as "Unpaid / Settle on Arrival"

### Steps:
1. Open `QuickAppointmentDialog` (click "حجز موعد جديد").
2. Select or create a walk-in patient.
3. Select service with rate `350 EGP`.
4. In the Financial section, select `غير مدفوع / سداد عند الحضور (Unpaid)`.
5. Submit the booking.

### Expected Outcome:
- Booking voucher shows:
  - Net Due: `350 EGP`
  - Paid: `0 EGP`
  - Remaining Balance: `350 EGP`
  - Status Badge: `غير مدفوع (Unpaid)` in amber.

---

## Scenario 3: Collect Payment Directly from Appointments Directory

### Steps:
1. Navigate to `/admin/appointments` -> Directory tab (or filter list).
2. Locate the unpaid appointment from Scenario 2.
3. Observe the financial cell: displays amber badge `غير مدفوع (350 EGP)`.
4. Click on the row action or financial badge to open the payment drawer/modal.
5. In the payment collection dialog:
   - Enter amount `350`.
   - Select payment method: `بطاقة بنكية / POS`.
   - Enter optional reference number: `POS-998811`.
   - Click "تسجيل السداد".

### Expected Outcome:
- Toast notification confirms: "تم تسجيل سداد المبلغ بنجاح".
- The appointment row badge updates immediately to green `مدفوع بالكامل (Paid)`.
- Remaining balance updates to `0 EGP`.

---

## Scenario 4: Click Patient Name in Queue View to Open Patient Card

### Steps:
1. Navigate to `/admin/queue` (Live Queue Board).
2. Locate an active patient card in the queue list (e.g. `#1`).
3. Click directly on the patient's name.

### Expected Outcome:
- `PatientQuickCardModal` opens instantly (<100ms) with backdrop blur.
- Displays:
  - Patient Header: Name, Egyptian phone with WhatsApp link, Age, Gender, Tier badge.
  - Queue Status Controls: "إدخال لغرفة الكشف", "إنهاء", "تسجيل غياب".
  - Financial Control Widget: Shows service name, fee, paid amount, due balance, and payment status badge.
  - Previous Debt Alert: Warns if patient has outstanding balances from earlier visits.

---

## Scenario 5: Collect Payment Inside the Queue Patient Card

### Steps:
1. In `PatientQuickCardModal` for an unpaid patient in the queue:
2. In the Financial Control section, click "تحصيل الرسوم".
3. Select payment method: `فودافون كاش / إنستاباي`.
4. Click "تأكيد واستلام المبلغ".

### Expected Outcome:
- Payment is processed via `collectAppointmentPaymentAction`.
- The financial widget inside the card immediately turns green `مدفوع بالكامل`.
- The live queue background reflects the updated paid status without requiring a page refresh.
