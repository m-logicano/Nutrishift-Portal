# Implementation Plan: Reception Confirmation Toggle & Public Online Appointment Booking View

**Branch**: `020-public-booking-and-confirmation-toggle` | **Date**: 2026-11-05 | **Spec**: [specs/020-public-booking-and-confirmation-toggle/spec.md](spec.md)

---

## Summary

This plan executes two critical clinic appointment capabilities:
1. **Receptionist Confirmation Toggle (`QuickAppointmentDialog.tsx` & `QuickBookingForm.tsx`)**:
   - Provide an explicit toggle switch for appointment confirmation status, **enabled by default** (Confirmed).
   - When enabled $\rightarrow$ `custom_confirmation_status: 'Confirmed'` (renders in Soft Red `#fce8e6` on the slot grid).
   - When disabled $\rightarrow$ `custom_confirmation_status: 'Unconfirmed'` (renders in Soft Yellow `#fef7e0` on the slot grid).
   - Persisted through `bookAppointment` into ERPNext Healthcare `Patient Appointment`.
2. **Customer-Facing Public Online Appointment Booking Page (`/book`)**:
   - Accessible to public unauthenticated visitors without login redirects (whitelisted in `src/auth.config.ts`).
   - High-converting 4-step wizard: Doctor selection, Service selection, Date/Slot selection with 120s Redis hold, and Patient details input.
   - Server action `publicBookAppointmentAction` with Egyptian phone validation, patient auto-lookup/creation, and creation of `Unconfirmed` appointments.
   - Comprehensive confirmation receipt with queue sequence number, WhatsApp contact CTA, and calendar export.

---

## Technical Context

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5.x.
- **Styling**: Tailwind CSS, Radix UI Primitives (`@radix-ui/react-switch`, `@radix-ui/react-dialog`, `@radix-ui/react-popover`).
- **Backend & Database**: ERPNext Healthcare v15 (MariaDB), Redis 6379 (idempotency locks & slot holds).
- **Timezone**: Africa/Cairo (`@/lib/timezone`).
- **Testing**: Vitest (`test/modules/appointments/`).
- **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Constitution Check

| Principle | Check | Status | Rationale |
| :--- | :--- | :--- | :--- |
| **I. Fail Loud** | Pass | ✅ | Explicit error toasts on booking or validation failures; zero silent fallbacks. |
| **II. No Hardcoded Values** | Pass | ✅ | All copy in Arabic/English dictionaries in `src/copy/appointments.ts`. |
| **III. Plan Before Act** | Pass | ✅ | Full spec, research, data model, contracts, and plan generated before code editing. |
| **IV. Non-Destructive Integration** | Pass | ✅ | Uses standard `custom_confirmation_status` custom field in ERPNext; zero vendor schema mutations. |
| **V. SOLID & View Separation** | Pass | ✅ | Clean separation: `public-booking.action.ts` for domain logic, `PublicBookingWizard.tsx` for presentation, `/book/page.tsx` for route view. |
| **VI. Strict Type Safety** | Pass | ✅ | Full Zod schema validation; `strict: true`; no `any`. |
| **VII. Test-Driven Verification** | Pass | ✅ | Unit and integration test coverage for public booking logic and confirmation toggling. |

---

## Project Structure & Affected Files

```text
specs/020-public-booking-and-confirmation-toggle/
├── spec.md              # Feature specification & acceptance criteria
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural research & decisions
├── data-model.md        # Enriched domain types & Zod schemas
├── contracts/           # Server action interface contracts
│   └── public-booking.contract.ts
└── quickstart.md        # Run & test validation guide
```

### Files to Modify / Create

1. **Domain & Application Layer**:
   - `src/modules/appointments/application/book-appointment.action.ts`:
     - Add `custom_confirmation_status` to `BookAppointmentInputSchema`.
     - Pass `custom_confirmation_status` to ERPNext `Patient Appointment` creation payload.
   - `src/actions/admin.ts`:
     - Update `receptionBookAppointmentAction` to accept `isConfirmed?: boolean` (defaulting to `true`).
     - Pass `custom_confirmation_status: isConfirmed !== false ? 'Confirmed' : 'Unconfirmed'` to `bookAppointment`.
   - `src/actions/public-booking.ts` *(new)*:
     - Public server actions without `requireAuth()`:
       - `publicBookAppointmentAction(input: PublicBookingInput)`
       - `acquirePublicSlotLeaseAction(practitionerId, date, startTime, phone)`
       - `releasePublicSlotLeaseAction(practitionerId, date, startTime)`
       - `getPublicAvailableSlotsAction(practitionerId, date, duration, locale)`
       - `getPublicServicesAction()`

2. **Authentication & Routing**:
   - `src/auth.config.ts`:
     - Verify `/book` is exempt from portal auth requirements.
   - `src/app/book/page.tsx` *(new)*:
     - Public appointment booking page rendering the customer-facing booking wizard.

3. **UI Components & Copy**:
   - `src/copy/appointments.ts`:
     - Add localization dictionaries for confirmation toggle (`confirmAttendanceLabel`, `confirmAttendanceHint`), public booking steps, form fields, and confirmation receipt.
   - `src/components/admin/QuickAppointmentDialog.tsx`:
     - Add confirmation toggle switch (checked by default).
     - Transmit `isConfirmed` in submission.
   - `src/components/admin/QuickBookingForm.tsx`:
     - Add confirmation toggle switch (checked by default).
     - Transmit `isConfirmed` in submission.
   - `src/components/public/PublicBookingWizard.tsx` *(new)*:
     - 4-step public online booking wizard (Doctor $\rightarrow$ Service $\rightarrow$ Slot with parity grid $\rightarrow$ Patient Details $\rightarrow$ Success).

4. **Tests**:
   - `test/modules/appointments/confirmation-toggle.test.ts` *(new)*:
     - Tests default confirmed status and toggled unconfirmed status.
   - `test/modules/appointments/public-booking.test.ts` *(new)*:
     - Tests public booking validation, patient lookup/upsert, and pending status creation.
