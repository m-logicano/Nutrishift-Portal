# Research & Technical Decisions: 074-manual-payment-clinic-confirmation

**Feature Branch**: `074-manual-payment-clinic-confirmation`  
**Date**: 2026-11-15  
**Domain**: Public Booking Confirmation & Dynamic Manual Payment Verification (Egypt Physical Clinic)

---

## 1. Conceptual Rectification: Clinic Confirmation vs Patient Commitment

### Decision
Invert the semantic model of confirmation on `http://localhost:3001/book`:
1. The patient has already confirmed their *intent* by choosing a doctor, service, slot, and submitting their contact info.
2. The appointment initial state is **`Pending Clinic Confirmation` (`بانتظار تأكيد العيادة`)**—the clinic reception owns the confirmation decision.
3. The patient can **prove their certainty / guarantee their booking** by submitting an advance manual payment (*إثبات الجدية وتأكيد الحجز بالدفع المسبق*).
4. Remove the confusing button *"تأكيد الحجز عبر واتساب"* that sent *"أرجو تأكيد الحضور، شكراً لكم"*. Replace it with:
   - Primary: *"تأكيد الحجز الفوري بالدفع المسبق (إثبات الجدية)"* (opens the dynamic manual payment options).
   - Secondary: *"مراسلة الاستقبال عبر واتساب للمتابعة"* (sends a polite inquiry about the pending booking request).

### Rationale
In real-world Egyptian clinic operations, patients who register online are awaiting slot approval from the reception desk. Many clinics suffer from high no-show rates for unverified online bookings. Offering an upfront manual payment channel (InstaPay / Vodafone Cash) provides a fast-track proof of certainty: patients who pay are immediately prioritized and verified, while patients who prefer to pay at the clinic remain tentatively scheduled until phone confirmation by reception.

### Alternatives Considered
- *Requiring payment as a prerequisite to booking*: Rejected. Requiring online payment before slot creation would drop booking conversions significantly for walk-in and physical consultation patients in Egypt who prefer cash on arrival.
- *Keeping client-side confirmation toggle*: Rejected. Confuses the user as to whether their appointment was successfully received.

---

## 2. Dynamic Manual Payment Settings Architecture

### Decision
Store manual payment methods dynamically inside `ClinicDefaults` under `manualPaymentSettings`:
```ts
export const ManualPaymentChannelSchema = z.object({
  id: z.string(), // 'instapay', 'vodafone_cash', 'bank_transfer', etc.
  type: z.enum(['instapay', 'vodafone_cash', 'bank_transfer', 'smart_wallet']),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  accountIdentifier: z.string().min(1), // e.g., 'nutrishift@instapay' or '01012345678' or IBAN
  accountHolderName: z.string().min(1), // e.g., 'د. محمود مصطفى' / 'عيادات نوتري شفت'
  instructionsAr: z.string().min(1),
  instructionsEn: z.string().min(1),
  qrCodeUrl: z.string().optional(),
  active: z.boolean().default(true),
  displayOrder: z.number().int().default(1),
});

export const ManualPaymentSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  channels: z.array(ManualPaymentChannelSchema).default([
    {
      id: 'instapay',
      type: 'instapay',
      nameAr: 'إنستاباي (InstaPay)',
      nameEn: 'InstaPay',
      accountIdentifier: 'nutrishift@instapay',
      accountHolderName: 'عيادات نوتري شفت التخصصية',
      instructionsAr: 'قم بالتحويل عبر تطبيق إنستاباي إلى المعرّف أعلاه، ثم اكتب رقم العملية أو اسم الحساب المحول منه.',
      instructionsEn: 'Transfer via InstaPay to the identifier above, then enter the transaction reference.',
      active: true,
      displayOrder: 1,
    },
    {
      id: 'vodafone_cash',
      type: 'vodafone_cash',
      nameAr: 'فودافون كاش ومحافظ المحمول',
      nameEn: 'Vodafone Cash & Mobile Wallets',
      accountIdentifier: '01062088820',
      accountHolderName: 'إدارة العيادة',
      instructionsAr: 'قم بتحويل المبلغ إلى رقم المحفظة، ثم سجل رقم هاتفك الذي قمت بالتحويل منه ورقم العملية.',
      instructionsEn: 'Transfer to the wallet number, then enter your sender phone number and reference.',
      active: true,
      displayOrder: 2,
    },
  ]),
});
```

### Rationale
- Strictly complies with Constitution Principle II (No Hardcoded Values).
- Allows clinic management to change mobile wallet numbers, InstaPay usernames, and bank transfer IBANs directly from `/admin/settings/booking-policies` without touching code or redeploying.
- Stored in the centralized `nutrishift_clinic_defaults` ERPNext Note and cached in Redis `clinic:defaults` with instant cache eviction upon updates (`revalidateTag('clinic-settings')`).

### Alternatives Considered
- *Hardcoding in `.env` (`NEXT_PUBLIC_INSTAPAY_USERNAME`)*: Rejected. Hard to change for clinic admins, doesn't support multiple dynamic payment channels or Arabic/English transfer instructions.
- *Separate ERPNext custom DocType*: Rejected as overly heavy when ERPNext Note + Redis SSOT is already established across the entire settings subsystem.

---

## 3. Payment Proof Storage & Life Cycle

### Decision
Store submitted manual payment proofs non-destructively in Redis:
- Key: `appointment:payment-proof:{appointmentId}` (TTL: 30 days).
- Hash/JSON structure:
  ```ts
  interface AppointmentPaymentProofRecord {
    appointmentId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    channelId: string; // 'instapay' | 'vodafone_cash' | etc.
    channelType: 'instapay' | 'vodafone_cash' | 'bank_transfer' | 'smart_wallet';
    accountIdentifier: string;
    transactionRef: string;
    senderPhone?: string;
    amount: number;
    currency: 'EGP';
    receiptImageUrl?: string;
    notes?: string;
    status: 'pending_review' | 'verified' | 'rejected';
    submittedAt: string; // ISO
    reviewedAt?: string;
    reviewedBy?: string;
    rejectionReason?: string;
  }
  ```
- Also maintain a Redis Set `appointments:pending-payment-proofs` storing `appointmentId`s currently awaiting reception review.
- On the `Patient Appointment` DocType in ERPNext:
  - Non-destructive note/tag: Append `[Manual Payment Proof: {channel} Ref: {ref}]` to `notes` or a dedicated custom field.
  - While under review: `custom_payment_status` remains `Unpaid` (or displayed in UI as `قيد مراجعة التحويل`).
  - `custom_confirmation_status` remains `Unconfirmed` until reception explicitly verifies.

### Rationale
Adheres to Constitution Principle IV (Non-Destructive External Integration). We do not modify core ERPNext DocType enum values. When reception clicks "اعتماد وتأكيد", standard ERPNext Sales Invoice and Payment Entry documents are created, and `custom_payment_status` is transitioned to `Paid`.

---

## 4. Reception Review & Confirmation Workflow

### Decision
In `/admin/appointments` (and `/admin/queue`):
1. **Visual Indicator**: Rows with an active proof record in `appointments:pending-payment-proofs` display a distinct badge: `إثبات تحويل 💳` (Amber with pulsing dot).
2. **Quick Drawer / Popover**: Clicking the badge opens the **Payment Proof Review Panel**:
   - Displays: Channel name & icon, transfer reference code, sender phone, amount, timestamp, and optional receipt screenshot.
   - Action 1: **"اعتماد الدفع وتأكيد الموعد ✓"** (Verify & Confirm):
     - Executes `verifyAppointmentPaymentProofAction(appointmentId, reviewedAmount, channelId, referenceNo)`.
     - Internally triggers ERPNext Sales Invoice creation and Payment Entry (`mode_of_payment` mapped to `InstaPay`, `Vodafone Cash`, etc.).
     - Sets appointment `paid_amount = reviewedAmount`, `custom_payment_status = 'Paid'`, `custom_confirmation_status = 'Confirmed'`.
     - Removes `appointmentId` from `appointments:pending-payment-proofs`.
     - Triggers automated WhatsApp confirmation message to patient: *"تم تأكيد موعدك بنجاح في عيادات نوتري شفت بعد استلام وتدقيق التحويل المالي..."*.
   - Action 2: **"رفض إثبات التحويل ✗"** (Reject Proof):
     - Prompts for reason (e.g., "لم يتم العثور على العملية في الحساب البنكي").
     - Sets record `status = 'rejected'`.
     - Reverts appointment to standard unconfirmed.
     - Logs audit trail via `logAudit`.

### Rationale
Receptionists have a clear, auditable, and single-click workflow. No manual calculations or dual entry needed.

---

## 5. Copy & Localization Architecture

### Decision
Place all copy in `src/copy/appointments.ts` and `src/copy/settings.ts` in both Arabic and English:
- `APPOINTMENTS_COPY.ar.publicBooking`:
  - `statusPendingClinicReview`: 'حالة الحجز الحالية: بانتظار تأكيد العيادة (Pending Clinic Confirmation)'
  - `statusPendingClinicReviewDesc`: 'تم تسجيل طلب حجزك بنجاح في جدول المواعيد، وسيقوم فريق الاستقبال بمراجعته والتواصل معك هاتفياً أو عبر واتساب لتأكيد الحضور النهائي.'
  - `proofOfCertaintyTitle`: 'تأكيد الحجز الفوري وإثبات الجدية'
  - `proofOfCertaintyDesc`: 'هل ترغب في تأكيد موعدك فوراً وضمان حجز الخانة؟ يمكنك سداد رسوم الاستشارة مسبقاً عبر وسائل الدفع المعتمدة أدناه.'
  - `payInAdvanceBtn`: 'سداد الرسوم وتأكيد الحجز الآن'
  - `selectPaymentMethod`: 'اختر وسيلة التحويل المناسبة:'
  - `copyAccountNotice`: 'تم نسخ بيانات الحساب بنجاح'
  - `enterTransactionRef`: 'رقم العملية أو الرقم المرجعي للتحويل'
  - `enterSenderPhone`: 'رقم الهاتف المحول منه (خاص بالمحافظ الإلكترونية)'
  - `submitProofBtn`: 'إرسال بيانات التحويل لتأكيد الحجز'
  - `proofSubmittedNotice`: 'تم إرسال إثبات التحويل بنجاح! جاري تدقيق العملية من قِبل إدارة العيادة لتأكيد موعدك فوراً.'
  - `sendWhatsappReceipt`: 'إرسال صورة الإيصال عبر واتساب العيادة'
- Corresponding English keys in `APPOINTMENTS_COPY.en.publicBooking`.
- Admin settings copy in `SETTINGS_COPY.bookingPolicies.manualPayments`.

### Rationale
Complies with Constitution Principle II and guarantees 100% Arabic and English localization fidelity.

---

## 6. Patient-Centric Contact Resolution & Profile Sync with Confirmation

### Decision
1. **Aggregate Root Respect**: Contact information (mobile, phone, email, name) belongs to the `Patient` entity, not `Patient Appointment` or `AppointmentPaymentProof`. An appointment is an ephemeral scheduling event referencing `patient: string` (Patient ID).
2. **Dynamic Contact Resolution**: Any display or communication needing the patient's phone resolves it from the linked `Patient` DocType (`patient.mobile` or `patient.phone`), falling back to transaction-provided details if the patient profile was created without one.
3. **Automatic Backfill**: If a patient record exists in ERPNext but lacks a mobile number (`!patient.mobile`), any phone provided during booking or payment proof submission automatically updates the `Patient` record in ERPNext.
4. **Divergence Detection & Non-Blocking Confirmation Prompt**:
   - If a patient enters a *different* phone number during booking or payment proof submission than what is recorded on their profile:
     - The transaction immediately uses the provided number for this booking, reminders, and payment proof.
     - The system flags the divergence and prompts the user with an explicit confirmation banner/modal:
       *"We noticed you used a different phone number (010...) for this transaction. Would you like to update your permanent profile contact number?"*
     - If the user confirms, a dedicated server action `confirmPatientProfileContactUpdateAction` updates `Patient.mobile` in ERPNext.
     - If the user ignores or declines, the profile remains unchanged.

### Rationale
- Eliminates the `patientPhone` schema failure where appointments lacked `custom_phone`.
- Conforms to Domain-Driven Design (DDD): Patient is the aggregate root for personal and contact details.
- Guarantees data quality in ERPNext by progressively enriching incomplete patient records.
- Protects patient privacy and profile accuracy by requiring explicit consent before overwriting permanent contact details.
