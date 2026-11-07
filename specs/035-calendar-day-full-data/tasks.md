# Tasks: Full Day Schedule & Complete Appointment Details on Calendar Day Click

**Input**: Design documents from `/specs/035-calendar-day-full-data/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/calendar-day-details.contract.ts`, `quickstart.md`  
**Target View**: `http://localhost:3001/admin/appointments?tab=calendar`  

---

## Phase 1: Setup & Localization Tokens

**Purpose**: Establish centralized bilingual copy tokens for all new full-data fields, phone triggers, financial states, and actions per Constitution Principle II.

- [X] T001 [P] Add Day Inspector full data copy tokens in `src/copy/appointments.ts` (Arabic and English) for:
  - Doctor selector labels (`allDoctors`, `doctorFilterLabel`).
  - Contact labels (`phone`, `callPatient`, `whatsappPatient`).
  - Financial badges & details (`paid`, `unpaid`, `partiallyPaid`, `feeTotal`, `amountPaid`, `paymentMode`).
  - Clinical timing & queue labels (`queueTicket`, `checkInTime`, `delayedBy`).
  - Action notices (`checkInSuccess`, `confirmSuccess`, `unconfirmSuccess`, `viewInFullDirectory`).

---

## Phase 2: Tests & Contract Setup

**Purpose**: Test contracts and helper functions before modifying component code (TDD).

- [X] T002 Update and expand `test/appointments-calendar-view.test.tsx` to verify:
  - Copy token presence in both Arabic and English dictionaries.
  - Contract props validation for `onSwitchToDirectory`.
  - Rendering of phone, doctor badge, financial status, and notes on appointment items.

---

## Phase 3: User Story 1 - Comprehensive Appointment Cards with Contact & Financial Data (Priority: P1)

**Goal**: When clicking a day card, each appointment card in the Day Inspector renders the complete operational data set: patient phone (with direct call and WhatsApp triggers), doctor name, payment badges (`مدفوع`, `غير مدفوع`, etc.), fees, notes, and queue timing.

- [X] T003 [US1] Enhance appointment card markup in `src/components/admin/AppointmentsCalendarView.tsx`:
  - Render patient phone number with clickable `tel:` and `https://wa.me/` shortcuts.
  - Render financial badge (`مدفوع`, `غير مدفوع`, `مدفوع جزئياً`) with `netAmount` and `paymentMode`.
  - Render doctor name and specialty badge on each card.
  - Render clinical/admin notes box with clean callout styling.
  - Render queue ticket sequence (`#queueSequence`) and actual check-in time when available.

---

## Phase 4: User Story 2 - Full Day Scope & Multi-Doctor Schedule Toggle (Priority: P1)

**Goal**: Clicking a day card fetches all appointments for the entire day across all doctors, providing an in-inspector doctor filter to switch between "الكل (جميع الأطباء)" and specific practitioners.

- [X] T004 [US2] Update `loadDayAppointments` in `src/components/admin/AppointmentsCalendarView.tsx`:
  - Call `getAppointmentsListAction({ date: selectedDayDate })` without hard practitioner restriction so the full day schedule is fetched.
  - Add `innerDoctorFilter` state defaulting to the currently selected calendar doctor (or `'all'`).
  - Render interactive doctor filter chips ribbon (`الكل (جميع الأطباء)` + each doctor with appointments on that day).
  - Filter displayed appointments based on `innerDoctorFilter`.

---

## Phase 5: User Story 3 - Interactive Front-Desk Actions & Confirmation Toggles (Priority: P2)

**Goal**: Enable receptionists to check-in patients (`تسجيل حضور`) and toggle confirmation status (`تأكيد الموعد`) directly from the Day Inspector.

- [X] T005 [US3] Wire in-place actions in `src/components/admin/AppointmentsCalendarView.tsx`:
  - Import `updateAppointmentStatusAction` and `updateConfirmationStatusAction` from `@/actions/admin`.
  - Implement optimistic `handleCheckIn(appointmentId)` updating status to `Checked In`.
  - Implement optimistic `handleToggleConfirmation(appointmentId, currentStatus)`.
  - Display non-blocking feedback notices on action completion and roll back if server fails.

---

## Phase 6: User Story 4 - Viewport Focus & Directory Deep-Link (Priority: P2)

**Goal**: Auto-scroll the Day Inspector into view when clicking any day card, and provide a 1-click CTA button to open that day in the full Appointments Directory.

- [X] T006 [US4] Add auto-scroll behavior in `src/components/admin/AppointmentsCalendarView.tsx`:
  - Attach a `useRef<HTMLDivElement>` to the Day Inspector container.
  - Trigger `inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })` upon day selection.
- [X] T007 [US4] Add Directory deep-link CTA in `src/components/admin/AppointmentsCalendarView.tsx`:
  - Add "عرض في سجل المواعيد الكامل" button in the inspector header invoking `onSwitchToDirectory?.(selectedDayDate)`.
- [X] T008 [US4] Connect `onSwitchToDirectory` in `src/components/admin/AppointmentsDeskManager.tsx`:
  - Wire callback to switch `activeTab` to `'directory'` and pre-set the directory custom date filter to the selected date.

---

## Phase 7: Verification Gate & Polish

**Purpose**: Ensure zero regressions and pass all project gates.

- [X] T009 Run `pnpm type-check` and fix any TypeScript compiler errors.
- [X] T010 Run `pnpm test test/appointments-calendar-view.test.tsx` and full suite `pnpm test`.
- [X] T011 Run `pnpm lint` and verify zero ESLint errors on modified files.
- [X] T012 Visual E2E verification on `http://localhost:3001/admin/appointments?tab=calendar`.
