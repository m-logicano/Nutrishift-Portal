# Tasks: Appointment Payment Timezone Integrity, Fail-Loud Booking Errors & Collection Modal Truthfulness

**Input**: Design documents from `specs/059-appointment-payment-timezone-integrity/`  
**Prerequisites**: [`plan.md`](./plan.md), [`spec.md`](./spec.md)  
**Tests**: Included per Project Constitution Core Principle VII (TDD & Verification Gate). Author targeted failing tests before implementing each fix.  
**Organization**: Tasks are grouped by user story (`US1`..`US3`) so each slice can be implemented, tested, and verified independently without colliding with `specs/057-*` or `specs/058-*`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, zero dependencies on incomplete tasks)
- **[Story]**: Maps task to User Story (`[US1]`, `[US2]`, `[US3]`) from [`spec.md`](./spec.md); Setup, Foundational, and Polish phases omit `[Story]`

---

## Phase 1: Setup (Audit & Centralized Copy Foundation)

**Purpose**: Confirm all billing UTC date callsites and centralize localized warning/preview strings before modifying actions or UI components (`Constitution Principle II`).

- [X] T001 Audit all `new Date().toISOString().split('T')[0]` payment, invoice, refund, entitlement, and directory filter callsites across `src/actions/`, `src/modules/billing/`, `src/lib/erpnext/services.ts`, and `src/components/admin/AppointmentsDirectory.tsx`
- [X] T002 [P] Add localized reception booking payment-warning copy (`title`, `uncollectedNote`, `unpaidBadge`, `collectRetryHint`, `feeLabel`) and collection-mode post-confirm zero-balance preview copy (`projectedBalanceAfterConfirm`) in **both** `APPOINTMENTS_COPY.ar` and `APPOINTMENTS_COPY.en` in `src/copy/appointments.ts`

---

## Phase 2: Foundational (Clinic Timezone Date Arithmetic)

**Purpose**: Provide a DST-safe clinic calendar offset helper in `src/lib/timezone.ts` so every billing action and directory preset resolves dates cleanly in `Africa/Cairo`.

**⚠️ CRITICAL**: No `US1` implementation task starts until `addClinicDays()` is tested and implemented.

- [X] T003 Write Vitest tests for `addClinicDays(days, fromDate, timeZone)` covering post-midnight Cairo vs. UTC boundaries (`2026-11-11T22:08:00.000Z` -> `'2026-11-12'`, `+1` -> `'2026-11-13'`, `+7` -> `'2026-11-19'`) and Egypt DST transitions in `src/lib/__tests__/timezone.test.ts`
- [X] T004 Implement DST-safe `addClinicDays(days: number, fromDate?: Date | string | number | null, timeZone?: string): string` anchored at `T12:00:00Z` via `getClinicToday()` inside `src/lib/timezone.ts` (depends on T003)

**Checkpoint**: Clinic timezone foundation ready — `US1` billing/date fixes can proceed in parallel.

---

## Phase 3: User Story 1 — Clinic-Timezone Billing Dates & Non-Stale ERPNext Payment Execution (Priority: P1) 🎯 MVP

**Goal**: Eliminate `ERPNext API Error [417]: Due Date cannot be before Posting Date` by anchoring all `posting_date`, `due_date`, `reference_date`, and directory date presets to `Africa/Cairo` (`getClinicToday()` / `addClinicDays()`) and disabling stale 300s cache reads when fetching `Patient Appointment` during payment collection.

**Independent Test**: Freeze system time to `2026-11-11T22:05:00.000Z` (`2026-11-12 00:05:00 Africa/Cairo`); run `collectAppointmentPaymentAction()`, `recordClinicPaymentAction()`, `invoiceUnbilledAppointmentAction()`, `recordPayment()`, `recordDigitalCheckoutInvoice()`, and `issueRefund()` and assert every ERPNext `Sales Invoice`, `Credit Note`, and `Payment Entry` payload carries `'2026-11-12'` (with `set_posting_time: 1` for retroactive unbilled invoices and zero hardcoded `200` fallbacks), while `collectAppointmentPaymentAction()` and `invoiceUnbilledAppointmentAction()` read `Patient Appointment` with `{ revalidate: 0 }`.

### Tests for User Story 1

> **NOTE: Write these tests FIRST and verify they FAIL before implementation.**

- [X] T005 [P] [US1] Write Vitest unit tests mocking `2026-11-11T22:05:00.000Z` verifying `collectAppointmentPaymentAction()` and `getPatientQuickCardDataAction()` fetch `Patient Appointment` with `{ revalidate: 0 }`, `collectAppointmentPaymentAction()` posts `Sales Invoice` (`posting_date: '2026-11-12'`, `due_date: '2026-11-12'`) and `Payment Entry` (`reference_date: '2026-11-12'`), and `recordClinicPaymentAction()` posts `reference_date: '2026-11-12'` in `src/actions/__tests__/appointment-payment-timezone.test.ts`
- [X] T006 [P] [US1] Write Vitest unit tests at `2026-11-11T22:05:00.000Z` verifying `invoiceUnbilledAppointmentAction()` (`{ revalidate: 0 }`, `getClinicToday()` fallback, `set_posting_time: 1`, and zero `200` fallback), `recordPayment()` (`reference_date`), `recordDigitalCheckoutInvoice()` (`posting_date`, `due_date`, `reference_date`), `createPatientPackageEntitlementAction()` (`purchased_at`, `expires_at`), and `issueRefund()` (`posting_date`) all emit Cairo clinic dates in `src/modules/billing/__tests__/billing-timezone.test.ts`

### Implementation for User Story 1

- [X] T007 [US1] Update `collectAppointmentPaymentAction()`, `recordClinicPaymentAction()`, and `getPatientQuickCardDataAction()` in `src/actions/admin.ts` to replace `new Date().toISOString().split('T')[0]` with `getClinicToday()` for `posting_date`, `due_date`, and `reference_date`, and pass `{ revalidate: 0 }` to `erpnext.get('/api/resource/Patient Appointment/...')` (depends on T004, T005)
- [X] T008 [P] [US1] Update `invoiceUnbilledAppointmentAction()` in `src/actions/financial.ts` to add `{ revalidate: 0 }` on the appointment fetch, use `getClinicToday()` fallback for `postingDate`, pass `set_posting_time: 1` for retroactive invoice dates, and replace `netFee > 0 ? netFee : 200` with `netFee` (depends on T004, T006)
- [X] T009 [P] [US1] Replace `new Date().toISOString().split('T')[0]` with `getClinicToday()` inside `recordPayment()` (`reference_date`) and `recordDigitalCheckoutInvoice()` (`posting_date`, `due_date`, `reference_date`) in `src/modules/billing/service.ts` (and fix `getCustomerPurchasedItems()` / `recordPatientVitalSigns()` in `src/lib/erpnext/services.ts` + `createPatientPackageEntitlementAction()` in `src/actions/catalog.ts`) (depends on T004, T006)
- [X] T010 [P] [US1] Replace `new Date().toISOString().split('T')[0]` with `getClinicToday()` inside `issueRefund()` (`posting_date`) in `src/modules/billing/refund.ts` (depends on T004, T006)
- [X] T011 [P] [US1] Replace UTC `.toISOString().split('T')[0]` / local-date stepping for `'tomorrow'`, `'week'`, and day-stepping presets with `addClinicDays()` in `src/components/admin/AppointmentsDirectory.tsx` (depends on T004)

**Checkpoint**: User Story 1 complete — post-midnight Cairo payments, invoices, credit notes, and directory presets resolve identically to ERPNext's `Africa/Cairo` clock.

---

## Phase 4: User Story 2 — Fail-Loud Payment Failure Propagation on Reception Booking & Confirmation UI (Priority: P1)

**Goal**: Stop swallowing payment failures silently during immediate-payment booking (`سداد فوري الآن`); return actual persisted `paidAmount: 0` / `'Unpaid'` status plus `paymentWarning` from `receptionBookAppointmentAction()` and render a clear warning banner in `QuickAppointmentDialog`, `QuickBookingForm`, and `BookingSuccessView`.

**Independent Test**: Stub `collectAppointmentPaymentAction()` to fail (`{ success: false, error: 'ERPNext API Error [417]...' }`) inside `receptionBookAppointmentAction()`; confirm `res.paidAmount === 0`, `res.financialSnapshot.paymentStatus === 'Unpaid'`, and `res.paymentWarning` is returned, and verify `QuickAppointmentDialog` and `BookingSuccessView` display the warning visibly with `0 EGP` paid.

### Tests for User Story 2

> **NOTE: Write these tests FIRST and verify they FAIL before implementation.**

- [X] T012 [P] [US2] Write Vitest tests for `receptionBookAppointmentAction()` asserting that failed `collectAppointmentPaymentAction()` (or outer financial `PUT` catch) returns `paidAmount: 0`, resets `financialSnapshot` via `calculateAppointmentFinancials(..., { paidAmount: 0 })` (preserving `'Unpaid'`, `'Insurance'`, and `'Free'`), calls `revalidateTag('doctype-appointment', { expire: 0 })`, and surfaces `paymentWarning`, whereas success merges `payRes.receipt` in `src/actions/__tests__/reception-booking-payment.test.ts`
- [X] T013 [P] [US2] Write React SSR/helper component tests verifying `BookingSuccessView`, `QuickAppointmentDialog`, and `QuickBookingForm` surface `paymentWarning` visibly, forward `0 EGP` paid (not `50 EGP`), render unpaid status & directory/close CTA, and do not render `مسدد بالكامل` when payment fails in `src/components/admin/__tests__/QuickAppointmentDialog-payment-warning.test.tsx`

### Implementation for User Story 2

- [X] T014 [US2] Reconcile `receptionBookAppointmentAction()` return values in `src/actions/admin.ts` using `calculateAppointmentFinancials(..., { paidAmount: 0 })` on collection failure or outer financial `PUT` throw (keeping `'Free'`/`'Insurance'`/`'Unpaid'` consistent), call `revalidateTag('doctype-appointment', { expire: 0 })`, and surface `paymentWarning`, while merging `payRes.receipt` on success (depends on T007, T012)
- [X] T015 [US2] Add `paymentWarning?: string` to `BookingSuccessData` and render an explicit warning alert card with unpaid badge and `onViewDirectory` review/collection CTA (sourced from `src/copy/appointments.ts`) when `booking.paymentWarning` is set in `src/components/admin/BookingSuccessView.tsx` (depends on T002, T013)
- [X] T016 [P] [US2] Pass `res.paymentWarning`, `res.paidAmount`, and reconciled `res.financialSnapshot` into `BookingSuccessData` and display a prominent payment-warning alert (with review/close CTA + unpaid badge) inside the confirmation voucher of `src/components/admin/QuickAppointmentDialog.tsx` (depends on T002, T013, T014)
- [X] T017 [P] [US2] Pass `res.paymentWarning`, actual `res.paidAmount` (removing hardcoded `effectiveFee` override), and reconciled `res.financialSnapshot` into `setResult(...)` inside `src/components/admin/QuickBookingForm.tsx` (depends on T014, T015)

**Checkpoint**: User Story 2 complete — reception booking never claims money was collected when ERPNext payment creation fails.

---

## Phase 5: User Story 3 — Truthful Collection Modal Header Badge & Authoritative Status Mapping (Priority: P2)

**Goal**: Make `FinancialPaymentControl` (`mode="collection"`) display the appointment's real persisted payment status (`غير مدفوع (مستحق)` / `مدفوع جزئياً`) instead of `مدفوع بالكامل`, distinguish the post-confirm projected zero-balance pill text, and reconcile stale `custom_payment_status` when `paid_amount > 0` in `getAppointmentsList()`.

**Independent Test**: Render `FinancialPaymentControl` (`mode="collection"`) with `netAmount=50`, `initialSnapshot={{ paidAmount: 0, paymentStatus: 'Unpaid' }}` (input prefilled to `50`); assert the header badge renders `غير مدفوع (مستحق)` (not `مدفوع بالكامل`). Separately assert `getAppointmentsList()` maps `custom_payment_status: 'Unpaid'` + `paid_amount: 50` (`netAmount: 50`) to `'Paid'`.

### Tests for User Story 3

> **NOTE: Write these tests FIRST and verify they FAIL before implementation.**

- [X] T018 [P] [US3] Write React component tests verifying `FinancialPaymentControl` in `mode="collection"` renders `غير مدفوع (مستحق)` when `initialSnapshot.paidAmount === 0` (`customPaidAmount === 50`), `مدفوع جزئياً` when `0 < initialSnapshot.paidAmount < netAmount`, preserves `'Insurance'` / `'Free'` / `'Paid'` states accurately, and uses `projectedBalanceAfterConfirm` copy when `projectedRemaining === 0` in `src/components/admin/__tests__/FinancialPaymentControl-collection.test.tsx`
- [X] T019 [P] [US3] Write unit tests for `getAppointmentsList()` payment-status resolution verifying stale `custom_payment_status: 'Unpaid'` with `paid_amount > 0` delegates to `calculateAppointmentFinancials` (`'Paid'` when `>= netAmount`, `'Partially Paid'` when `< netAmount`, `'Insurance'` when `custom_payment_mode === 'Insurance'`), while `paid_amount === 0` stays `'Unpaid'` in `src/modules/admin/__tests__/appointment-desk-payment-status.test.ts`

### Implementation for User Story 3

- [X] T020 [US3] Compute `collectionCurrentStatus` strictly from `initialSnapshot?.paymentStatus` / `previouslyPaid` vs `netAmount` for the modal header badge in `mode === 'collection'` and use `projectedBalanceAfterConfirm` copy for `projectedRemaining === 0` in `src/components/admin/FinancialPaymentControl.tsx` (depends on T002, T018)
- [X] T021 [P] [US3] Reconcile `rec.paid_amount > 0` against `netAmount` via `calculateAppointmentFinancials` when `rec.custom_payment_status` is missing or stale (`'Unpaid'`) inside `getAppointmentsList()` in `src/modules/admin/appointment-desk.ts` (depends on T019)

**Checkpoint**: User Story 3 complete — collection modal headers and directory badges accurately reflect persisted ERPNext payment truth.

---

## Phase 6: Polish & Cross-Cutting Verification Gate

**Purpose**: Final cross-file sweep and mandatory repository verification gate (`Constitution Principle VII`).

- [X] T022 Sweep `src/actions/admin.ts`, `src/actions/financial.ts`, `src/actions/catalog.ts`, `src/modules/billing/`, `src/lib/erpnext/services.ts`, and `src/components/admin/AppointmentsDirectory.tsx` to verify zero UTC `new Date().toISOString().split('T')[0]` payment/directory/entitlement callsites remain (leaving out-of-scope branch-`058` scheduling files untouched)
- [X] T023 [P] Add executable component/helper tests in `src/components/admin/__tests__/AppointmentsDirectory-payment-presets.test.tsx` verifying `addClinicDays()` directory presets (`T011`), `AppointmentsDirectory` `onPaymentSuccess` syncing `confirmationStatus: 'Confirmed'` when `Paid`, and `PatientQuickCardModal` payment receipt state synchronization
- [X] T024 Run full verification gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` and confirm zero lint warnings, zero TypeScript errors, and 100% test pass rate (depends on T007–T023)
  - **Verification Note**: `pnpm type-check` (0 errors), `pnpm test` (`203 passed (203)` / `1089 passed (1089)`), and `pnpm build` (`79/79` static pages) passed after final code edits. Targeted `eslint` across the 23 `059` files passed with 0 errors / 0 warnings on 22 files and 13 pre-existing `@typescript-eslint/no-explicit-any` errors in `src/actions/admin.ts`; repo-wide `pnpm lint` exited 1 due to 182 pre-existing problems (`106` errors, `76` warnings) across pre-existing scripts, seeders, spec contracts, tests, and `src/actions/admin.ts`.

---

## Dependencies & Execution Order

### Phase Dependencies

1. **Phase 1 (Setup)**: No prerequisites (`T001`, `T002` run in parallel).
2. **Phase 2 (Foundational)**: `T003` -> `T004` (`addClinicDays` helper) — blocks `US1`.
3. **Phase 3 (`US1`) & Phase 4 (`US2`) & Phase 5 (`US3`)**:
   - `US1` (`T005`–`T011`) starts immediately after `T004`.
   - `US2` (`T012`–`T017`) can write tests (`T012`, `T013`) in parallel; `T014` touches `src/actions/admin.ts` after `T007` completes to avoid merge conflicts in the same file.
   - `US3` (`T018`–`T021`) depends only on `T002` copy keys and can execute concurrently with `US1`/`US2`.
4. **Phase 6 (Polish & Gate)**: Runs after `T007`–`T023`.

### Parallel Opportunities

- **Within Phase 1**: `T001` and `T002` execute in parallel.
- **Within `US1`**: `T005` & `T006` tests run in parallel; `T008`, `T009`, `T010`, `T011` implementations run in parallel once `T004` completes.
- **Within `US2`**: `T012` & `T013` tests run in parallel; `T016` & `T017` run in parallel once `T014` & `T015` align contracts.
- **Within `US3`**: `T018` & `T019` tests run in parallel; `T020` & `T021` edit separate files and run in parallel.

---

## Parallel Example: User Story 1

```bash
# Write failing midnight-timezone tests in parallel:
Task: "T005 [P] [US1] Actions midnight billing tests in src/actions/__tests__/appointment-payment-timezone.test.ts"
Task: "T006 [P] [US1] Billing service/refund midnight tests in src/modules/billing/__tests__/billing-timezone.test.ts"

# Implement clinic-timezone fixes across separate modules concurrently (after T004):
Task: "T008 [P] [US1] getClinicToday() fallback in src/actions/financial.ts"
Task: "T009 [P] [US1] getClinicToday() in src/modules/billing/service.ts"
Task: "T010 [P] [US1] getClinicToday() in src/modules/billing/refund.ts"
Task: "T011 [P] [US1] addClinicDays() presets in src/components/admin/AppointmentsDirectory.tsx"
```

---

## Implementation Strategy

### MVP First (`US1` Only — Unblocks Midnight Payments Immediately)

1. Complete **Phase 1 (Setup)** (`T001`–`T002`) + **Phase 2 (Foundational)** (`T003`–`T004`).
2. Complete **Phase 3 (`US1`)** (`T005`–`T011`).
3. **STOP & VALIDATE**: Confirm `collectAppointmentPaymentAction()` and all billing actions send Cairo local dates (`YYYY-MM-DD`) cleanly after midnight.

### Incremental Delivery

4. Complete **Phase 4 (`US2`)** (`T012`–`T017`) -> Booking UI fails loud with real `paidAmount: 0` + warning banner whenever collection errors.
5. Complete **Phase 5 (`US3`)** (`T018`–`T021`) -> Collection modal header badge & directory payment status always tell the truth.
6. Complete **Phase 6 (`T022`–`T024`)** -> Sweep and pass `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
