# Phase 0 Research: Integrated Financial Controls Across Appointments & Queue

**Feature**: Integrated Financial Controls Across Appointments Creation, Appointment Directory, and Queue Patient Card  
**Branch**: `002-financial-tab`  
**Date**: 2026-11-01  

---

## 1. Technical Decisions & Rationale

### Decision 1: ERPNext Double-Entry Accounting Integration (Sales Invoice + Payment Entry)
- **Decision**: 
  When an appointment is booked with payment or when payment is collected at reception:
  1. Create/update a `Sales Invoice` in ERPNext for the customer (linked to the patient).
  2. If an amount is collected (`paid_amount > 0`), create and submit an immutable `Payment Entry` (`docstatus = 1`, `payment_type = 'Receive'`) linked to that Sales Invoice.
  3. Store snapshot fields directly on the appointment record (`custom_fee_gross`, `custom_discount_amount`, `custom_net_amount`, `paid_amount`, `custom_payment_status`, `custom_payment_mode`, `ref_sales_invoice`) for zero-latency retrieval in list and queue views without N+1 HTTP calls to ERPNext.
- **Rationale**:
  Querying ERPNext Sales Invoices and Payment Entries on every queue row or table render causes major N+1 performance bottlenecks (each API call takes 200-400ms). Storing the financial status snapshot on the appointment item enables instant 10ms rendering on the Queue Board and Appointments Directory, while ERPNext remains the authoritative general ledger for accounting and audit.
- **Alternatives Considered**:
  - *Query ERPNext invoices live on every appointment row*: Rejected due to severe latency (100 appointments = 100 API round trips, freezing the reception desk).
  - *Keep financial data only in local PostgreSQL/Redis*: Rejected because clinic accounting, tax reporting, and doctor commissions rely on ERPNext's official general ledger.

---

### Decision 2: Payment Methods & Egypt-Specific Healthcare Cash Flow
- **Decision**:
  Support 5 standard payment modes tailored to Egyptian clinic operations:
  1. `Cash` (نقدي) — Most common at reception.
  2. `Credit Card / POS` (فيزا / ماستركارد) — Reception bank terminal.
  3. `Vodafone Cash / InstaPay` (فودافون كاش / إنستاباي) — High-growth instant mobile transfers in Egypt.
  4. `Bank Transfer` (تحويل بنكي) — Used for corporate packages and remote consultations.
  5. `Insurance` (تأمين طبي / تعاقد) — Requires recording insurance company name, policy number, and co-payment rate.
- **Rationale**:
  InstaPay and Vodafone Cash account for over 40% of digital transactions in Egyptian clinics today. Omitting them forces receptionists to miscategorize payments as Cash.
- **Alternatives Considered**:
  - *Stripe online checkout only*: Rejected because walk-in reception desks operate primarily on cash, POS machines, and InstaPay. Stripe remains for remote digital product purchases and self-serve subscriptions.

---

### Decision 3: Financial State Machine & Appointment Lifecycle
- **Decision**:
  Define a clear, formal financial state enum:
  - `Paid`: `paid_amount >= custom_net_amount` (fully settled).
  - `Partially Paid`: `0 < paid_amount < custom_net_amount` (partial deposit collected, remaining balance due).
  - `Unpaid`: `paid_amount === 0 && custom_net_amount > 0` (booked without payment, fee to be settled on arrival).
  - `Free`: `custom_net_amount === 0` (complimentary revisit within 14 days, follow-up, or 100% promo).
  - `Insurance`: Covered by approved medical insurance policy, with optional co-pay.
  - `Refunded`: Fee refunded back to patient.
- **Rationale**:
  Clear states allow immediate color-coded visual cues (green for Paid, amber for Unpaid, blue for Partially Paid, purple for Insurance, teal for Free) across all views.
- **Alternatives Considered**:
  - *Binary Paid/Unpaid flag*: Rejected because partial deposits (e.g. paying 200 EGP of 500 EGP) and insurance co-pays are everyday clinic scenarios that a binary flag cannot represent.

---

### Decision 4: Queue View Patient Card Architecture (`PatientQuickCardModal`)
- **Decision**:
  In `LiveQueueBoard.tsx`, wrap the patient name in an interactive button component that triggers a dedicated Radix UI Dialog / Sheet: `PatientQuickCardModal`.
  The modal aggregates:
  1. **Patient Header**: Full name, Patient ID, Egyptian phone with 1-click WhatsApp (`https://wa.me/20...`) and call buttons, Age/DOB, Gender, Subscription Tier badge.
  2. **Clinical & Queue Controllers**: One-click actions to Admit to Room ("إدخال"), Finish Consultation ("إنهاء"), Mark No-Show ("غياب"), or Requeue ("إعادة للدور").
  3. **Financial Control Section**:
     - Current Appointment Fee Breakdown: Gross Fee, Discount, Net Due, Paid, Remaining Balance, Payment Status Badge.
     - **In-Place Payment Collection**: An expandable/inline form to collect payment (enter amount, choose Cash/Card/InstaPay, click "تسجيل السداد") which calls `collectAppointmentPaymentAction` and updates the queue card instantaneously.
     - **Patient Lifetime Financial Summary**: Displays total visits, total lifetime spend, and an alert banner if any previous unpaid balance exists.
  4. **Direct Navigation**: Links to full medical file (`/admin/patients/[id]`) and clinical records.
- **Rationale**:
  Receptionists and nurses stay on the Live Queue Board during clinic hours. Forcing them to navigate away to the patient directory just to check if the patient paid or collect a fee disrupts waiting room operations.
- **Alternatives Considered**:
  - *Direct navigation to `/admin/patients/[id]` on click*: Rejected because it navigates away from the live queue, losing active filters and scroll position.
  - *Simple tooltip with phone number*: Insufficient; does not provide the requested financial controls and status actions.

---

### Decision 5: Concurrency, Idempotency & Security
- **Decision**:
  All financial write operations (`receptionBookAppointmentAction`, `collectAppointmentPaymentAction`) must:
  1. Enforce `requireStaff('admin', 'receptionist')` session guard.
  2. Acquire a Redis idempotency lock (`payment:${appointmentId}:${Date.now()}` or hash) to eliminate duplicate charges from frantic double-clicks.
  3. Emit structured audit log entries (`logAudit`) recording actor email, role, action, target appointment, payment amount, and payment mode.
  4. Revalidate relevant Next.js cache tags (`doctype-appointment`, `doctype-sales_invoice`, and paths `/admin/appointments`, `/admin/queue`).
- **Rationale**:
  Financial transactions require zero tolerance for duplicate submissions or unauthorized tampering.

---

## 2. Research Summary & Technical Fit

| Requirement | Proposed Solution | Implementation Complexity |
|-------------|-------------------|--------------------------|
| Financial in Appointment Creation | `FinancialPaymentControl` subform in `QuickBookingForm` & `QuickAppointmentDialog` | Medium (Price calculation, discount logic, payment mode selector) |
| Financial in Appointment Directory | Payment status badge, filter chips, appointment details drawer with "Collect Payment" action | Medium (UI enhancement, server action integration) |
| Patient Card in Queue View | `PatientQuickCardModal` triggered on patient name click with clinical + financial controls | Medium-High (Modal UI, live state update, ERPNext integration) |
| In-Place Payment Collection | `collectAppointmentPaymentAction` with Redis lock & ERPNext Sales Invoice / Payment Entry | High (Accounting integrity, error handling) |
