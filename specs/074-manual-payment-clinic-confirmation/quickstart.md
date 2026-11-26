# Quickstart Validation Guide: 074-manual-payment-clinic-confirmation

This guide documents runnable validation scenarios that prove the feature works end-to-end.

---

## Prerequisites

1. Development server running at `http://localhost:3001` (or local port).
2. Redis running and connected (`REDIS_URL`).
3. ERPNext Healthcare backend reachable or mock client active.
4. Receptionist / Admin account logged in for `/admin/appointments` testing.

---

## Scenario 1: Voucher Semantics & Pending Clinic Confirmation Display

### Steps
1. Navigate to `http://localhost:3001/book`.
2. Select Dr. Mahmoud Mostafa (`Mahmoud Mostafa`), consultation service (`كشف جديد`), and an available slot.
3. Enter patient details (Name: "أحمد عبد الله", Egyptian Phone: `01012345678`), and click submit.
4. Inspect the generated voucher.

### Expected Outcomes
- **Status Badge**: Displays `بانتظار تأكيد العيادة ⏳ (Pending Clinic Confirmation)`.
- **Status Notice**: Displays centralized copy explaining:
  *"حالة الحجز الحالية: بانتظار تأكيد العيادة. تم تسجيل طلب حجزك بنجاح، وسيقوم فريق الاستقبال بمراجعته والتواصل معك هاتفياً أو عبر واتساب لتأكيد الحضور وترتيب تفاصيل الزيارة."*
- **No Inverted Confirmation Buttons**: Does NOT display confusing buttons asking the patient to "confirm their attendance" to themselves.
- **Certainty Fast-Track Prompt**: Displays section *"تأكيد الحجز الفوري وإثبات الجدية (سداد الرسوم عبر إنستاباي / المحافظ)"*.

---

## Scenario 2: Configuring Dynamic Manual Payment Channels in Admin

### Steps
1. Navigate to `/admin/settings/booking-policies`.
2. Locate the new **وسائل الدفع اليدوي المعتمدة (إنستاباي / محافظ الهاتف / التحويل البنكي)** card.
3. Edit the InstaPay handle: set `nutrishift@instapay`, account name: `عيادات نوتري شفت`.
4. Click **حفظ سياسات الحجز**.
5. Re-check the voucher on `http://localhost:3001/book`.

### Expected Outcomes
- Admin settings persist to Redis cache and ERPNext Note with success feedback.
- The public booking voucher dynamically displays the updated InstaPay handle and instructions without requiring application redeployment or code modifications.

---

## Scenario 3: Patient Submits Advance Payment Proof (Proof of Certainty)

### Steps
1. On the booking voucher from Scenario 1, click **سداد الرسوم وتأكيد الحجز الآن**.
2. Select **إنستاباي (InstaPay)**.
3. Copy the InstaPay handle (verify 1-click clipboard copy feedback).
4. Enter Transaction Reference: `IP-20261115-99881`.
5. Click **إرسال إثبات التحويل لتأكيد الحجز**.

### Expected Outcomes
- Server action `submitAppointmentPaymentProofAction` validates the submission.
- Payment proof record is stored in Redis key `appointment:payment-proof:{appointmentId}` with 30-day TTL.
- The voucher updates status to `قيد تدقيق التحويل المالي (Payment Under Review)`.
- A WhatsApp action link is provided to instantly send the transfer screenshot to the clinic reception WhatsApp.

---

## Scenario 4: Receptionist Reviews & Approves Payment Proof

### Steps
1. Log in to the clinic admin portal and navigate to `/admin/appointments`.
2. In the appointments list, locate the appointment for "أحمد عبد الله".
3. Verify that the row displays a distinct badge: `إثبات تحويل 💳`.
4. Click on the badge to open the **Payment Proof Verification Drawer**.
5. Verify that the drawer shows:
   - Channel: InstaPay (`nutrishift@instapay`)
   - Reference: `IP-20261115-99881`
   - Amount: 500 EGP
6. Click **اعتماد الدفع وتأكيد الحجز ✓**.

### Expected Outcomes
- Server action `verifyAppointmentPaymentProofAction` executes:
  - ERPNext `Patient Appointment` `custom_payment_status` is updated to `Paid`.
  - ERPNext `Patient Appointment` `custom_confirmation_status` is updated to `Confirmed`.
  - ERPNext Sales Invoice and Payment Entry are generated with `mode_of_payment = 'InstaPay'`.
- The appointment updates in real-time in the Appointments Directory to `مؤكد ✓` and `مدفوع`.
- Redis pending proof key is cleared, and audit log `appointment.payment_proof_verified` is recorded.

---

## Scenario 5: Patient-Centric Contact Resolution & Profile Update Confirmation

### Steps
1. Navigate to `/book` and complete an appointment booking.
2. On the voucher, click **سداد الرسوم وتأكيد الحجز الآن** and enter payment proof details.
3. Submit the payment proof.

### Expected Outcomes
- Server action `submitAppointmentPaymentProofAction` resolves the patient's phone from the linked `Patient` record in ERPNext (`patient.mobile`), and never expects `custom_phone` on the `Patient Appointment` DocType.
- Zero schema crashes: `AppointmentPaymentProofSchema` validates successfully without throwing `too_small: expected string to have >=1 characters`.
- **Automatic Backfill**: If the patient profile in ERPNext had no mobile number, ERPNext `Patient.mobile` is automatically updated.
- **Divergence & Confirmation Prompt**: If the patient entered a different phone number than their stored profile phone:
  - The payment proof uses the new phone for this transaction/receipt.
  - An interactive non-blocking prompt asks: *"هل ترغب في تحديث رقم هاتفك المسجل في ملفك الشخصي إلى الرقم الجديد؟"*
  - Clicking "تأكيد التحديث" calls `confirmPatientProfileContactUpdateAction` and updates the permanent `Patient` record.
