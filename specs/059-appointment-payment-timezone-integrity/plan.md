# Implementation Plan: Appointment Payment Timezone Integrity, Fail-Loud Booking Errors & Collection Modal Truthfulness

**Branch**: `059-appointment-payment-timezone-integrity` | **Date**: 2026-11-12 | **Spec**: [`specs/059-appointment-payment-timezone-integrity/spec.md`](./spec.md)  
**Input**: Feature specification from `specs/059-appointment-payment-timezone-integrity/spec.md`

---

## Summary

Fix the four root causes behind unpaid appointments and `ERPNext API Error [417]: Due Date cannot be before Posting Date` when booking with immediate payment (`سداد فوري الآن`) or manually collecting appointment fees (`FinancialPaymentControl` `mode="collection"`):
1. Replace all UTC `new Date().toISOString().split('T')[0]` date derivations in payment/invoicing/refund Server Actions, billing services, and directory presets with `getClinicToday()` / DST-safe `addClinicDays()` (`Africa/Cairo`), and fetch `Patient Appointment` with `{ revalidate: 0 }` inside `collectAppointmentPaymentAction()`.
2. Reconcile `receptionBookAppointmentAction()` return state with real collection outcome so failed collections return `paidAmount: 0`, `paymentStatus: 'Unpaid'`, and `paymentWarning`, and render an explicit failure banner in `QuickAppointmentDialog`, `QuickBookingForm`, and `BookingSuccessView`.
3. Decouple `FinancialPaymentControl` collection header status from the unsubmitted `customPaidAmount` input field so unpaid/partial appointments show their true current status until collected, clarify the projected-balance pill wording in `src/copy/appointments.ts`, and reconcile stale `custom_payment_status` when `paid_amount > 0` in `getAppointmentsList()`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16.4.3 (App Router), React 19.3.0  
**Primary Dependencies**: `zod`, `Intl.DateTimeFormat` (`src/lib/timezone.ts`), Next.js Server Actions + `revalidateTag`/`revalidatePath`, ERPNext v15 REST gateway (`erpnext`), Tailwind CSS + Lucide icons  
**Storage**: ERPNext Healthcare (`Patient Appointment`, `Sales Invoice`, `Payment Entry`) + Redis (idempotency locks, clinic audit logs)  
**Testing**: Vitest (`pnpm test`), TypeScript compiler (`pnpm type-check`), ESLint (`pnpm lint`), Next.js production build (`pnpm build`)  
**Target Platform**: Node.js server runtime + React client browser components  
**Project Type**: Full-stack multi-tenant healthcare clinical portal  
**Constraints**:
- Strictly read-only reference workspace `mdiprove-local` (never modified)
- Constitution Principles I–VII (`Fail Loud`, `No Hardcoded Values`, `Plan Before Act`, `Non-Destructive External Integration`, `SOLID`, `Strict Type Safety`, `TDD & Verification Gate`)
- Coordinated non-interference: leaves `specs/057-assessment-pathway-fixes/`, `specs/058-*`, and `.specify/feature.json` untouched

---

## Constitution Check

*GATE: Verified against `.specify/memory/constitution.md` (v1.0.1).*

| Principle | Status | Enforcement in Feature 059 |
|---|---|---|
| **I. Fail Loud** | PASS | `receptionBookAppointmentAction` stops returning fake `paidAmount` on collection error; `QuickAppointmentDialog`, `QuickBookingForm`, and `BookingSuccessView` surface `paymentWarning` visibly; `collectAppointmentPaymentAction` reads uncached `{ revalidate: 0 }` ERPNext doc state. |
| **II. No Hardcoded Values** | PASS | All new alert titles, warning hints, and projected-balance copy live in `src/copy/appointments.ts`; timezone default uses `CLINIC_TIMEZONE` (`Africa/Cairo`) in `src/lib/timezone.ts`. |
| **III. Plan Before Act** | PASS | Isolated under `specs/059-appointment-payment-timezone-integrity/` (`spec.md`, `plan.md`, `tasks.md`) prior to source code edits; leaves `057`/`058`/`.specify/feature.json` untouched. |
| **IV. Non-Destructive External Integration** | PASS | Zero ERPNext DocType mutations; respects `Sales Invoice` native `set_posting_time = 0` behavior cleanly by matching ERPNext's `Africa/Cairo` `Today` via `getClinicToday()`. |
| **V. SOLID & View-Component Separation** | PASS | Pure date math stays in `src/lib/timezone.ts`, domain reconciliation stays in `src/modules/admin/appointment-desk.ts` and pure helpers, UI rendering stays inside `src/components/admin/`. |
| **VI. Strict Type Safety** | PASS | Zero `any` introduced; `BookingSuccessData` and `receptionBookAppointmentAction` return types remain strongly typed. |
| **VII. TDD & Verification Gate** | PASS | Targeted Vitest unit/component tests written before implementation across timezone math (`addClinicDays`), ERPNext midnight payment actions, booking fail-loud UI, and `FinancialPaymentControl` header badge accuracy, followed by `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## Project Structure

### Documentation (`specs/059-appointment-payment-timezone-integrity/`)

```text
specs/059-appointment-payment-timezone-integrity/
├── spec.md    # Functional requirements (FR-001..FR-009), User Stories (US1..US3), SCs (SC-001..SC-004)
├── plan.md    # Architecture & phased remediation strategy (this file)
└── tasks.md   # Actionable dependency-ordered implementation checklist (/speckit-tasks)
```

### Source Code Affected (`c:\wamp64\www\Nutrishift-Portal\`)

```text
src/
├── lib/
│   ├── timezone.ts                                        # Add DST-safe addClinicDays() helper
│   └── __tests__/timezone.test.ts                         # Unit tests for midnight & DST addClinicDays() / getClinicToday()
├── copy/
│   └── appointments.ts                                    # Add projectedCollectionCopy & paymentFailureAlert copy keys
├── actions/
│   ├── admin.ts                                           # Fix getClinicToday() in recordClinicPaymentAction & collectAppointmentPaymentAction (+ revalidate: 0), reconcile receptionBookAppointmentAction financial outcome (+ revalidateTag)
│   ├── catalog.ts                                         # Fix getClinicToday() / addClinicDays() in createPatientPackageEntitlementAction
│   ├── financial.ts                                       # Use getClinicToday(), { revalidate: 0 }, set_posting_time: 1, and fail-loud netFee in invoiceUnbilledAppointmentAction
│   └── __tests__/appointment-payment-timezone.test.ts     # Midnight UTC vs Cairo tests + receptionBookAppointmentAction fail-loud paymentWarning tests
├── modules/
│   ├── billing/
│   │   ├── service.ts                                     # Use getClinicToday() in recordPayment & recordDigitalCheckoutInvoice
│   │   ├── refund.ts                                      # Use getClinicToday() in issueRefund
│   │   └── __tests__/billing-timezone.test.ts             # Midnight Cairo date tests for digital billing, invoicing & refund
│   └── admin/
│       ├── appointment-desk.ts                            # Reconcile stale custom_payment_status vs paid_amount > 0 via calculateAppointmentFinancials
│       └── __tests__/appointment-desk-payment-status.test.ts # Unit tests for ERPNext payment status reconciliation
└── components/admin/
    ├── AppointmentsDirectory.tsx                          # Use addClinicDays() for tomorrow/week/step presets & sync confirmationStatus on payment
    ├── BookingSuccessView.tsx                             # Add paymentWarning?: string to BookingSuccessData & render warning alert banner
    ├── QuickAppointmentDialog.tsx                         # Forward res.paymentWarning & true persisted paidAmount / financialSnapshot + warning CTA
    ├── QuickBookingForm.tsx                               # Forward res.paymentWarning & res.paidAmount (remove hardcoded effectiveFee override)
    ├── FinancialPaymentControl.tsx                        # Compute collection header badge from initialSnapshot/previouslyPaid (not customPaidAmount input)
    └── __tests__/
        ├── FinancialPaymentControl-collection.test.tsx    # Verify collection modal shows Unpaid/Partially Paid/Insurance/Free/Paid badges truthfully
        ├── QuickAppointmentDialog-payment-warning.test.tsx # Verify QuickAppointmentDialog, QuickBookingForm & BookingSuccessView surface paymentWarning & 0 paid
        └── AppointmentsDirectory-payment-presets.test.tsx # Verify addClinicDays() directory presets, confirmationStatus sync & QuickCard payment receipt state
```

**Structure Decision**: Reuse the existing Next.js App Router, server actions, billing domain modules, and admin components directly without introducing unnecessary new abstraction layers or touching unrelated spec directories (`057`, `058`).

---

## Phased Implementation Strategy

1. **Phase 1 — Setup & Shared Timezone / Copy Foundation**: Add DST-safe `addClinicDays()` to `src/lib/timezone.ts` and localized payment-warning / projected-balance copy keys in `src/copy/appointments.ts`.
2. **Phase 2 — US1 (Clinic-Timezone Billing Dates & Uncached Appointment Fetch)**: Fix all UTC `toISOString().split('T')[0]` calls in `src/actions/admin.ts`, `src/actions/financial.ts`, `src/modules/billing/service.ts`, `src/modules/billing/refund.ts`, and `src/components/admin/AppointmentsDirectory.tsx`, plus `{ revalidate: 0 }` on `collectAppointmentPaymentAction()`'s appointment fetch, backed by frozen-clock (`22:05Z`) Vitest tests.
3. **Phase 3 — US2 (Fail-Loud Reception Booking Payment Propagation)**: Update `receptionBookAppointmentAction()` to return real persisted `paidAmount: 0` / `'Unpaid'` snapshot when collection fails (or `payRes.receipt` when it succeeds), update `BookingSuccessData`, `BookingSuccessView`, `QuickAppointmentDialog`, and `QuickBookingForm`, and verify via React/Vitest component tests.
4. **Phase 4 — US3 (Collection Modal Badge Truthfulness & Status Reconciliation)**: Fix `FinancialPaymentControl` `mode === 'collection'` header status vs input preview pill, reconcile `paid_amount > 0` in `appointment-desk.ts`, and verify with unit/component tests.
5. **Phase 5 — Polish & Mandatory Verification Gate**: Audit remaining `.toISOString().split('T')[0]` payment call sites and pass `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
