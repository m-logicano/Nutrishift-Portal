# Implementation Plan: Integrated Financial Controls Across Appointments & Queue

**Branch**: `002-financial-tab` | **Date**: 2026-11-01 | **Spec**: [Feature Specification](spec.md)

**Input**: Feature specification from `/specs/002-financial-tab/spec.md`

---

## Deployment Prerequisites

> [!CAUTION]
> The following ERPNext schema customizations **must exist** in the target ERPNext instance before any code that writes financial data is executed. These are not code tasks — they are ERPNext admin-level customizations via **Customize Form** on the `Patient Appointment` doctype.

| Field Name | Field Type | Options / Notes |
|------------|-----------|-----------------|
| `custom_fee_gross` | Currency | Base service fee before discount |
| `custom_discount_amount` | Currency | Discount applied (fixed EGP amount) |
| `custom_net_amount` | Currency | `gross - discount`; Net amount due |
| `custom_payment_status` | Select | `Paid, Partially Paid, Unpaid, Insurance, Free` |
| `custom_payment_mode` | Select | `Cash, Credit Card / POS, Vodafone Cash / InstaPay, Bank Transfer, Insurance` |
| `ref_sales_invoice` | Link → Sales Invoice | ERPNext Sales Invoice name linked to this appointment |

> Document verified/created fields in `specs/002-financial-tab/erpnext-customizations.md` before implementation begins. This is **Task T000** in the task list.

---

## Summary

Integrates comprehensive financial controls across the Nutrishift reception and queue workflows:
1. **Appointment Creation**: Dynamic pricing, discount calculation (percent or fixed amount), payment mode selector (Cash, POS Card, Vodafone Cash/InstaPay, Bank Transfer, Insurance), immediate or deferred payment tracking, and automated ERPNext Sales Invoice and Payment Entry generation in `QuickBookingForm` and `QuickAppointmentDialog`.
2. **Appointment Directory**: Visual financial status badges (Paid, Unpaid, Partially Paid, Insurance), filtering by payment status, and an in-place "Collect Payment" action in `AppointmentsDirectory`.
3. **Queue View**: In `LiveQueueBoard`, clicking any patient name opens a rich `PatientQuickCardModal` displaying patient demographics, clinical/queue status controllers, and dedicated financial controls (current visit fee, payment status, 1-click in-place payment collection, and lifetime unpaid debt alert).

---

## Technical Context

**Language/Version**: TypeScript 5.x / React 19 / Next.js 16 (App Router)  
**Primary Dependencies**: Tailwind CSS v4, Lucide React, Radix UI Dialog, Zod, BullMQ  
**Storage**: ERPNext (v14/v15 Healthcare General Ledger), Redis (locks & caching), Server Actions  
**Testing**: Vitest (`test/admin-financial-controls.test.ts`, `test/admin-reception-booking.test.ts`)  
**Target Platform**: Web (Desktop Reception Desk + Tablet/Mobile Receptionist & Nurse interfaces)  
**Project Type**: Healthcare Clinical Reception & Queue Management Web Application  
**Performance Goals**: <100ms for Queue Patient Card opening; <500ms for Payment Entry submission  
**Constraints**: Zero duplicate payment records (Redis idempotency); zero regression on existing appointment tests; double-entry accounting integrity in ERPNext  
**Scale/Scope**: 4 primary views (`QuickBookingForm`, `QuickAppointmentDialog`, `AppointmentsDirectory`, `LiveQueueBoard`) + 2 new reusable components (`FinancialPaymentControl`, `PatientQuickCardModal`) + 2 server actions

**`FinancialPaymentControl` Dual-Mode Contract**:
The component accepts a `mode: 'creation' | 'collection'` prop that changes its behavior:
- **`creation` mode** (used in `QuickBookingForm`, `QuickAppointmentDialog`): Renders inline as a form section; outputs values via `onChange` callback; does NOT call any server action itself; validation is optional (receptionist can defer payment).
- **`collection` mode** (used in `AppointmentsDirectory` drawer, `PatientQuickCardModal`): Renders as a self-contained payment form; calls `collectAppointmentPaymentAction` on submit; paid amount is required; shows existing invoice balance as pre-fill.
- Insurance sub-section renders conditionally when `paymentMode === 'Insurance'` in either mode, capturing `insuranceCompany`, `copayAmount`, and `claimReference`.

**`getPatientQuickCardDataAction` Concurrency Requirement**:
This action must fetch 3 ERPNext resources (Patient profile, active appointment, invoice history) in parallel using `Promise.all([...])` to stay within the 100ms SC-002 target. Serial calls would average 90–180ms. This is a hard implementation constraint, not a suggestion.  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Simplicity First**: Reuses existing `erpnext` client and `Payment Entry` patterns; avoids new external microservices or databases.
- [x] **Security By Default**: All financial write actions protected with `requireStaff('admin', 'receptionist')`; input validated by strict Zod schemas; double-click race conditions blocked via Redis idempotency locks.
- [x] **Test-Driven Thinking**: Unit and integration test suites defined for price/discount calculations, payment status transitions, and server actions.
- [x] **Observability**: Every payment collection logs an audit entry to Redis via `logAudit`.
- [x] **Reference Codebases Policy**: `mdiprove-local` was consulted strictly as read-only reference for healthcare payment workflows and UI inspiration. Zero edits made to `mdiprove-local`.

---

## Project Structure

### Documentation (this feature)

```text
specs/002-financial-tab/
├── spec.md              # Feature specification with user stories and requirements
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 technical research & rationale
├── data-model.md        # Phase 1 data entities, schemas, and state machine
├── contracts/           # Phase 1 interface contracts
│   ├── collect-payment.contract.md
│   ├── patient-quick-card.contract.md
│   └── reception-booking-financial.contract.md
└── quickstart.md        # Phase 1 end-to-end validation scenarios
```

### Source Code (repository root)

```text
src/
├── actions/
│   └── admin.ts                                # Extended receptionBookAppointmentAction, collectAppointmentPaymentAction, getPatientQuickCardDataAction
├── components/admin/
│   ├── FinancialPaymentControl.tsx             # [NEW] Reusable financial subform (fee, discount %, payment mode, paid amount)
│   ├── PatientQuickCardModal.tsx               # [NEW] Rich dialog opened on patient click in queue with details + financial controls
│   ├── QuickBookingForm.tsx                    # [UPDATED] Integrates FinancialPaymentControl in desk wizard
│   ├── QuickAppointmentDialog.tsx             # [UPDATED] Integrates FinancialPaymentControl in quick modal
│   ├── BookingSuccessView.tsx                  # [UPDATED] Shows complete financial receipt voucher
│   ├── AppointmentsDirectory.tsx               # [UPDATED] Financial status badges, filters, in-place payment collection
│   └── LiveQueueBoard.tsx                      # [UPDATED] Interactive patient name button triggering PatientQuickCardModal
├── modules/
│   ├── admin/
│   │   └── appointment-desk.ts                 # Extended TodayAppointmentItem with financial snapshot fields
│   └── billing/
│       ├── types.ts                            # Domain interfaces: PaymentMode, FinancialPaymentStatus, AppointmentFinancialSnapshot
│       └── service.ts                          # ERPNext Sales Invoice and Payment Entry creation logic
test/
├── admin-financial-controls.test.ts            # [NEW] Test suite for discount logic, financial calculations, and payment collection
├── admin-reception-booking.test.ts             # Regression verification
└── quick-appointment-dialog.test.ts            # Regression verification
```

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| *None*    | Standard React 19 / Next.js Server Actions and Radix UI components | N/A |
