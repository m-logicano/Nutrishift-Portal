# Tasks: Appointments Booking Tab Localization

**Input**: Design documents from `specs/045-booking-tab-localization/`
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`

---

## Phase 1: Foundational Dictionaries (Blocking Prerequisites)

**Purpose**: Establish the centralized typed copy dictionaries before components consume them.

- [x] T001 Extend `src/copy/appointments.ts` with `desk`, `quickBooking`, and `paymentControl` dictionaries for both Arabic (`ar`) and English (`en`).
- [x] T002 Extend `src/lib/i18n/dictionaries.ts` with `tabCalendar`, `quickAppointmentBtn`, and `noPatientsYet` in `PortalTranslations['reception']` across `saTranslations`, `egTranslations`, and `enTranslations`.

---

## Phase 2: User Story 1 - Quick Booking Form Main Fields, Package Banners & Addons Localization (Priority: P1)

**Goal**: Ensure all text, badges, durations, package entitlement indicators, and add-on services in `QuickBookingForm` adapt dynamically to the selected locale (`en` vs `ar`/`eg`/`sa`/`ae`).

- [x] T003 [US1] Localize total duration badge, active package entitlement banner, and balance deduction in `src/components/admin/QuickBookingForm.tsx`.
- [x] T004 [US1] Localize primary service label (`serviceTypeLabel`), duration unit (`minutesUnit`), and customization badges in `src/components/admin/QuickBookingForm.tsx`.
- [x] T005 [US1] Localize Add-ons Accordion in `src/components/admin/QuickBookingForm.tsx` (selected count badge, total added summary, hint, available count, list direction, duration/fee formatting, remove tooltips, and footer summary).
- [x] T006 [US1] Localize summary card slot duration format, package waiver notice, and submit button loading state in `src/components/admin/QuickBookingForm.tsx`.

---

## Phase 3: User Story 2 - Full Localization of Financial Payment Control (Priority: P1)

**Goal**: Provide complete bilingual support (`ar`/`en`) for all payment timing options, payment methods, presets, currency tokens, and insurance inputs in `FinancialPaymentControl`.

- [x] T007 [US2] Connect `useSafeLocale()` and localized `copy.paymentControl` in `src/components/admin/FinancialPaymentControl.tsx` to dynamically translate payment modes and preset options.
- [x] T008 [US2] Localize payment timing buttons, descriptions, insurance form fields, reference number inputs, currency badges, and stepper buttons in `src/components/admin/FinancialPaymentControl.tsx`.
- [x] T009 [US2] Localize ledger metrics, payment statuses, and discount controls in `src/components/admin/FinancialPaymentControl.tsx`.

---

## Phase 4: User Story 3 - Appointments Desk Header Actions & Tabs Localization (Priority: P2)

**Goal**: Localize parent navigation tabs and top-level action buttons in `AppointmentsDeskManager`.

- [x] T010 [US3] Replace hardcoded Arabic text for "حجز موعد سريع" and "التقويم وسعة الأطباء" with localized dictionary keys in `src/components/admin/AppointmentsDeskManager.tsx`.

---

## Phase 5: User Story 4 - Patient Search Combobox Empty & Loading States (Priority: P2)

**Goal**: Ensure empty patient search states display in the active language.

- [x] T011 [US4] Replace hardcoded Arabic in empty patient directory state with localized key in `src/components/admin/PatientSearchCombobox.tsx`.

---

## Phase 6: Verification & Quality Gate

**Goal**: Verify zero regressions and validate bilingual behavior.

- [x] T012 Run unit tests and type-check: `pnpm type-check && pnpm test test/components/admin/quick-booking-doctor-customization.test.tsx`.
- [x] T013 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
