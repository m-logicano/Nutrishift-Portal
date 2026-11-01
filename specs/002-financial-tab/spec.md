# Feature Specification: Integrated Financial Controls Across Appointments Creation, Appointment Directory, and Queue Patient Card

**Feature Branch**: `002-financial-tab`  
**Created**: 2026-11-01  
**Status**: Draft  
**Input**: User description: "plan how to inegrate financial in veiws of appoitnemnts creation - view - and in queue view when click patient name opens patient card has it deaitl and controllers inclduign fiannclial control"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Financial Integration in Appointment Creation Wizard & Dialog (Priority: P1)
Receptionist or admin creates an appointment either via the Reception Desk form (`QuickBookingForm`) or the popup dialog (`QuickAppointmentDialog`). Upon selecting the service/doctor, the financial section dynamically displays pricing, allows optional discount application, captures immediate payment or deferred desk settlement, and produces an ERPNext Sales Invoice and Payment Entry.

**Why this priority**:
Front-desk receptionists cannot operate without knowing whether a consultation is paid, free (revisit), or pending payment. Tying billing directly to appointment creation eliminates manual double-entry in ERPNext and prevents uncollected clinic fees.

**Independent Test**:
Create an appointment with Service Fee = 500 EGP, 10% discount (= 450 EGP net), Payment Mode = "Cash", Paid Amount = 450 EGP. Verify:
1. Appointment is created with status "Open".
2. Financial snapshot records Gross = 500, Discount = 50, Net = 450, Paid = 450, Balance = 0, Status = "Paid".
3. ERPNext Sales Invoice and Payment Entry are created and linked.
4. Booking success voucher displays the receipt breakdown.

**Acceptance Scenarios**:
1. **Given** receptionist selects a consultation service with standard rate 500 EGP, **When** receptionist enters a 50 EGP discount and selects payment status "Paid" with mode "Cash", **Then** the form calculates Net Due = 450 EGP, records 450 EGP collected, and submits both booking and payment to ERPNext.
2. **Given** patient chooses to pay later upon arrival, **When** receptionist selects payment status "Unpaid / Settle at Desk", **Then** the appointment is booked with Net Due = 500 EGP, Paid = 0 EGP, Payment Status = "Unpaid", and invoice marked as unpaid without a Payment Entry.
3. **Given** patient has valid insurance coverage, **When** receptionist selects "Insurance Covered", **Then** system prompts for Co-pay amount (if any) and records insurance provider and remaining claim amount.

---

### User Story 2 - Financial Visibility & In-Place Settlement in Appointment Directory (Priority: P1)
Receptionist views the daily or filtered appointments in `AppointmentsDirectory`. Each appointment displays a prominent financial status badge (Paid, Unpaid, Partially Paid, Insurance) with fee and balance. Receptionist can click an appointment to open an Appointment Financial Drawer, view invoice details, and immediately collect payment if outstanding.

**Why this priority**:
Receptionists manage hundreds of patient visits daily and must spot unpaid appointments instantly at check-in or checkout, collecting fees in 1 click without leaving the directory table.

**Independent Test**:
Filter appointments by "Unpaid / متبقي سداد". Click on an unpaid appointment row (e.g. 500 EGP due). Click "تحصيل رسوم", select "Card / POS", enter 500 EGP, and confirm. Verify the status badge updates to "Paid", remaining balance becomes 0 EGP, and ERPNext records the payment entry.

**Acceptance Scenarios**:
1. **Given** the appointments directory table is loaded, **When** reviewing rows, **Then** each row displays a distinct badge: Paid (green), Partially Paid (blue with balance), Unpaid (amber/rose with balance), or Insurance (purple).
2. **Given** an appointment has an unpaid balance of 300 EGP, **When** receptionist clicks the financial badge or row action "تحصيل رسوم", **Then** a quick payment modal opens pre-filled with 300 EGP, allowing payment method selection (Cash, POS Card, Vodafone Cash/InstaPay) and instant settlement.
3. **Given** receptionist filters by status, **When** clicking the "Unpaid / مستحق السداد" filter chip, **Then** only appointments with outstanding balance > 0 are displayed.

---

### User Story 3 - Queue View Patient Name Click Opens Comprehensive Patient Card with Financial Controllers (Priority: P1)
In the Live Queue Board (`LiveQueueBoard` on `/admin/queue`), receptionist or doctor clicks on any patient name in the queue list. A rich `PatientQuickCardModal` (or slide-over sheet) opens immediately. It displays full patient details, queue/exam status controllers, clinical shortcuts, and dedicated **Financial Controllers** (current visit fee, payment status, 1-click collect payment button, patient lifetime debt/balance, and invoice history).

**Why this priority**:
In the waiting room and clinic hallway, receptionists and nurses monitor the queue board. They need to verify if the waiting patient has settled their fees before admitting them to the doctor's room, and collect payments directly from the queue board without navigating to another tab.

**Independent Test**:
On `/admin/queue`, click on patient name "سارة أحمد" in the queue list. Verify:
1. `PatientQuickCardModal` opens showing: Name, ID, Phone with WhatsApp action, Age/DOB, Subscription Tier, and Insurance info.
2. Clinical/Queue controls: "إدخال لغرفة الكشف" (Admit), "إنهاء الكشف" (Finish), "تسجيل غياب" (No-Show).
3. Financial controls: Current appointment service fee (e.g. 500 EGP), Paid (0 EGP), Due (500 EGP), and an active "تحصيل الرسوم الآن" button.
4. Clicking "تحصيل الرسوم الآن" allows collecting 500 EGP via Cash/Card/InstaPay, instantly updating the queue card and ERPNext.
5. Displays lifetime account status: Total previous visits, lifetime spending, and any previous unpaid balance alert.

**Acceptance Scenarios**:
1. **Given** a patient is in the queue with status "Scheduled" and unpaid consultation, **When** receptionist clicks the patient's name, **Then** `PatientQuickCardModal` opens showing "غير مسدد: 500 ج.م" with an amber alert and a prominent "تحصيل الرسوم" button.
2. **Given** receptionist collects payment inside `PatientQuickCardModal`, **When** payment succeeds, **Then** the modal updates the financial status to "مدفوع بالكامل" with a green checkmark, closes or allows printing receipt, and updates the queue card without full page reload.
3. **Given** patient has previous unpaid debt from an earlier visit, **When** opening the patient card, **Then** an alert banner warns: "يوجد مديونية سابقة مستحقة على المريض بقيمة [المبلغ]".

---

## Edge Cases

- **Zero-Fee Consultation (Free Revisit / Follow-up)**:
  - If service is a follow-up ("إعادة كشف") within the allowed revisit window, fee is 0 EGP. Form automatically disables payment collection, sets financial status to "Free / مجاني (إعادة)", and skips payment entry.
- **Package / Subscription Session Deduction**:
  - If patient is enrolled in an active nutrition package or subscription tier that includes visits, form allows selecting "Deduct from Package / خصم من الباقة", setting fee to 0 EGP with reference to the package ID.
- **Partial Payment**:
  - Patient pays 200 EGP of a 500 EGP consultation fee in cash, promising the remaining 300 EGP later. System records 200 EGP payment, flags status as "Partially Paid", and marks 300 EGP as outstanding on the invoice and queue card.
- **Multi-Payment Modes**:
  - Support for Cash, Card (POS), Vodafone Cash / InstaPay, Bank Transfer, and Insurance Direct Billing.
- **Concurrent Payment / Double Click**:
  - Protected by Redis idempotency lock (`payment:${appointmentId}:${timestamp}`) to prevent duplicate payments if receptionist double-clicks.
- **ERPNext API Failure**:
  - Fail-loud with clear Arabic and English toast notification; does not corrupt state.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a unified `FinancialPaymentControl` component capable of being rendered in:
  1. Appointment Creation Form (`QuickBookingForm`).
  2. Quick Appointment Dialog (`QuickAppointmentDialog`).
  3. Appointment Directory Details (`AppointmentsDirectory`).
  4. Live Queue Patient Card (`PatientQuickCardModal`).
- **FR-002**: System MUST calculate gross amount, discount (percent or fixed value), net amount, amount paid, and remaining balance for any appointment.
- **FR-003**: System MUST support standard payment modes: `Cash` (نقدي), `Credit Card / POS` (فيزا / ماستركارد), `Vodafone Cash / InstaPay` (فودافون كاش / إنستاباي), `Bank Transfer` (تحويل بنكي), and `Insurance` (تأمين صحي).
- **FR-004**: System MUST store financial state on the `Patient Appointment` or linked `Sales Invoice`:
  - `billing_item`: Service item code.
  - `custom_fee_gross`: Base consultation/service fee.
  - `custom_discount_amount`: Applied discount.
  - `custom_net_amount`: Net due amount.
  - `paid_amount`: Total amount received so far.
  - `custom_payment_status`: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Insurance' | 'Free'.
  - `custom_payment_mode`: Selected payment method.
  - `ref_sales_invoice`: Linked ERPNext Sales Invoice name.
- **FR-005**: System MUST make patient names in `LiveQueueBoard` interactive clickable buttons with hover cue, keyboard accessibility (`Enter` / `Space`), and aria-labels.
- **FR-006**: System MUST render `PatientQuickCardModal` upon clicking a patient in `LiveQueueBoard`, displaying:
  1. Patient Identity & Contact (Name, ID, Egyptian Phone, WhatsApp link, Age, Gender).
  2. Insurance & Subscription Tier badges.
  3. Queue & Clinical Status Controllers (Admit, Complete, No-Show, Requeue).
  4. Financial Section (Current visit financial status, In-place "Collect Payment" form, Lifetime outstanding balance alert, recent invoices).
  5. Navigation links to full profile (`/admin/patients/[id]`) and clinical records.
- **FR-007**: System MUST provide a Server Action `collectAppointmentPaymentAction` that:
  - Validates staff authentication and permissions (admin / receptionist).
  - Acquires Redis idempotency lock.
  - Generates or updates ERPNext Sales Invoice and Payment Entry (docstatus=1).
  - Updates the appointment's `paid_amount` and `custom_payment_status`.
  - Revalidates paths `/admin/appointments`, `/admin/queue`, and `/admin/dashboard`.
  - Emits audit log entry in Redis.
- **FR-008**: System MUST display financial badges in `AppointmentsDirectory` table and provide filtering by payment status (`All`, `Paid`, `Unpaid / Due`, `Insurance`).
- **FR-009**: System MUST update `BookingSuccessView` to display a complete financial voucher receipt showing service fee, discount, net amount, paid amount, remaining balance, and payment method.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Receptionists can configure discounts, payment status, and payment mode during appointment creation in under 5 seconds without leaving the wizard.
- **SC-002**: Clicking a patient name in `LiveQueueBoard` opens `PatientQuickCardModal` in under 100ms.
- **SC-003**: 100% of collected payments produce an immutable ERPNext Payment Entry (docstatus=1) with zero duplicate payments under double-click testing.
- **SC-004**: Outstanding balance and payment status are immediately visible on the Queue Board and Appointments Directory with clear visual distinction (green/blue/amber/purple badges).
- **SC-005**: Zero regression in all existing appointment booking and directory tests (`test/admin-reception-booking.test.ts`, `test/quick-appointment-dialog.test.ts`).

---

## Assumptions

- Clinic currency is primarily Egyptian Pound (`EGP`), with USD support if configured in clinic settings.
- ERPNext is the authoritative system of record for accounting (`Sales Invoice` and `Payment Entry`).
- Redis idempotency handles race conditions and prevents double submission.
- Receptionists and clinic admins have authorization to collect payments and apply discounts.
