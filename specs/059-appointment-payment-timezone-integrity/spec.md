# Feature Specification: Appointment Payment Timezone Integrity, Fail-Loud Booking Errors & Collection Modal Truthfulness

**Feature Branch**: `059-appointment-payment-timezone-integrity`  
**Created**: 2026-11-12  
**Status**: Ready for Tasks  
**Input**: User diagnosis & follow-up request: fix why appointments booked or collected around midnight Cairo time remain Unpaid (`ERPNext API Error [417]: Due Date cannot be before Posting Date`), why booking confirmation falsely displays paid amounts when collection fails, and why the collection modal header badge displays `مدفوع بالكامل` while `paidAmount` is `0`.

---

## 1. Problem Context

Production diagnostics at `00:02`–`00:08 AM` `Africa/Cairo` (`22:02Z`–`22:08Z` UTC on the previous calendar day) surfaced four interlocking defects in the appointment payment pipeline:

1. **UTC vs. Clinic Timezone Mismatch Causing ERPNext HTTP 417**: `collectAppointmentPaymentAction()` (`src/actions/admin.ts`) and sibling billing flows (`src/modules/billing/service.ts`, `src/modules/billing/refund.ts`, `src/actions/admin.ts` `recordClinicPaymentAction`, `src/actions/financial.ts`, and `src/components/admin/AppointmentsDirectory.tsx` date presets) use `new Date().toISOString().split('T')[0]` (UTC). Between `00:00` and `01:59 AM` Cairo (`02:59 AM` DST), `today` evaluates to yesterday's UTC date while ERPNext (`System Settings.time_zone = "Africa/Cairo"`, `Sales Invoice.set_posting_time = 0`) defaults `posting_date` to Cairo's today. Posting `due_date: yesterday` without aligning `posting_date` triggers `ERPNext API Error [417]: Due Date cannot be before Posting Date`, preventing `Sales Invoice` and `Payment Entry` creation and leaving `Patient Appointment` `Unpaid` (`paid_amount = 0`, `invoiced = 0`).
2. **Stale Appointment Read Cache During Payment Collection**: `collectAppointmentPaymentAction()` calls `erpnext.get('/api/resource/Patient Appointment/...')` with default `revalidate: 300`, risking stale `paid_amount`, `ref_sales_invoice`, and fee fields during manual payment retries.
3. **Silent Payment Failure Swallowing During Reception Booking**: When `willCollect` is `true`, `receptionBookAppointmentAction()` sets `Patient Appointment` to `Unpaid` (`paid_amount = 0`) first and calls `collectAppointmentPaymentAction()`. When payment fails, it attaches `paymentWarning` while still returning `success: true` with `paidAmount` copied from the uncollected snapshot. `QuickAppointmentDialog.tsx` and `QuickBookingForm.tsx` / `BookingSuccessView.tsx` ignore `res.paymentWarning`, telling the receptionist `50 EGP` was collected even though ERPNext remains `Unpaid`.
4. **Misleading Collection Modal Badge & Unreconciled Native Paid Status**: In `FinancialPaymentControl.tsx` (`mode="collection"`), `calculatedStatus` reads `effectivePaidAmount = customPaidAmount` (the prefilled input field `50`) rather than previously paid amount (`0`), causing the top header badge to claim `مدفوع بالكامل` ("Paid in full") before payment succeeds; meanwhile `projectedBalanceNone` (`تمت تسوية الحساب بالكامل ✓`) reads like an already-settled state rather than a projected post-collection preview. Additionally, `getAppointmentsList()` (`src/modules/admin/appointment-desk.ts`) trusts a stale `custom_payment_status: "Unpaid"` even if `paid_amount > 0` was recorded natively in ERPNext.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 — Clinic-Timezone Billing Dates & Non-Stale ERPNext Payment Execution (Priority: P1) 🎯 MVP

As a receptionist collecting immediate or deferred appointment fees (and as a billing service issuing invoices, payment entries, or credit notes around midnight `Africa/Cairo`), I need every ERPNext `posting_date`, `due_date`, `reference_date`, and appointment directory preset to use the clinic's local calendar date (`getClinicToday()` / `Africa/Cairo`) and read uncached appointment state so ERPNext never rejects payments with `Due Date cannot be before Posting Date` (`417`).

**Why this priority**: Currently all immediate bookings and manual payment collections fail completely between `00:00` and `01:59 AM` (`02:59 AM` DST) Cairo time, blocking receptionists from invoicing or collecting fees.

**Independent Test**: Freeze system clock to `2026-11-11T22:08:00.000Z` (`2026-11-12 00:08:00 Africa/Cairo`), run `collectAppointmentPaymentAction()`, `recordClinicPaymentAction()`, `invoiceUnbilledAppointmentAction()`, `recordDigitalCheckoutInvoice()`, and `issueRefund()`, and assert all ERPNext payloads use `posting_date: '2026-11-12'`, `due_date: '2026-11-12'`, and `reference_date: '2026-11-12'` (with `set_posting_time: 1` when invoicing backdated unbilled appointments) while `collectAppointmentPaymentAction`, `getPatientQuickCardDataAction`, and `invoiceUnbilledAppointmentAction` read `Patient Appointment` with `{ revalidate: 0 }`.

**Acceptance Scenarios**:

1. **Given** UTC date is `2026-11-11` (`22:05Z`) and Cairo local date is `2026-11-12` (`00:05 AM`), **When** `collectAppointmentPaymentAction()` posts a `Sales Invoice` and `Payment Entry`, **Then** `posting_date`, `due_date`, and `reference_date` are all `'2026-11-12'` (equal to ERPNext `System Settings` Cairo date).
2. **Given** an appointment was just updated to `paid_amount = 0` or partially paid within the past 5 minutes, **When** `collectAppointmentPaymentAction()` fetches `Patient Appointment`, **Then** it passes `{ revalidate: 0 }` so live `paid_amount`, `custom_net_amount`, `billing_item`, and `ref_sales_invoice` are never served from a 300s cache.
3. **Given** a receptionist switches presets (`tomorrow`, `week`) in `AppointmentsDirectory` after midnight Cairo time, **When** target dates are computed, **Then** they use a clinic-timezone date-offset helper rather than UTC `toISOString().split('T')[0]`.

---

### User Story 2 — Fail-Loud Payment Propagation on Reception Booking & Confirmation UI (Priority: P1)

As a receptionist booking an appointment with immediate payment (`سداد فوري الآن`), if `collectAppointmentPaymentAction()` fails after creating the appointment, I must immediately see an explicit payment failure warning and the true persisted unpaid status (`0 EGP` paid / `مستحق السداد`), never a fake "Paid `50 EGP`" voucher.

**Why this priority**: Silently claiming payment succeeded causes lost revenue, double-confusion at the desk, and violates Constitution Principle I (Fail Loud).

**Independent Test**: Mock `collectAppointmentPaymentAction()` returning `{ success: false, error: 'ERPNext API Error [417]...' }` during `receptionBookAppointmentAction()`, verify returned `paidAmount === 0`, `financialSnapshot.paymentStatus === 'Unpaid'`, `financialSnapshot.paidAmount === 0`, and `paymentWarning` is populated, and render `QuickAppointmentDialog`, `QuickBookingForm`, and `BookingSuccessView` confirming the warning alert displays loudly alongside `0 EGP` paid and an action to review/collect in the directory.

**Acceptance Scenarios**:

1. **Given** `willCollect === true` and `collectAppointmentPaymentAction()` returns `{ success: false }` or throws, **When** `receptionBookAppointmentAction()` returns `success: true` (appointment booked, payment uncollected), **Then** `paidAmount` is `0`, `financialSnapshot.paidAmount` is `0`, `financialSnapshot.remainingBalance` equals `netAmount`, `financialSnapshot.paymentStatus` matches `calculateAppointmentFinancials(..., { paidAmount: 0 })` (`'Unpaid'`, `'Insurance'`, or `'Free'`), and `paymentWarning` contains the exact upstream failure message.
2. **Given** `receptionBookAppointmentAction()` returns `paymentWarning`, **When** `QuickAppointmentDialog` or `QuickBookingForm` renders the confirmation view (`BookingSuccessView`), **Then** the UI displays an explicit visible warning banner containing `paymentWarning`, shows `0 EGP` collected (not `50 EGP`), and labels the financial badge `مستحق في الاستقبال` instead of `مسدد بالكامل`.
3. **Given** `collectAppointmentPaymentAction()` succeeds during `receptionBookAppointmentAction()`, **When** confirmation returns, **Then** `paidAmount` and `financialSnapshot` reflect `payRes.receipt` (`salesInvoiceId`, `paymentEntryId`, `paymentStatus`, `paidAmount`).

---

### User Story 3 — Truthful Collection Modal Header Badge & Authoritative Status Mapping (Priority: P2)

As a receptionist opening the fee collection modal (`FinancialPaymentControl` in `collection` mode) or viewing appointments in the directory after native ERPNext payments, I must see the appointment's **actual current payment status** (`مستحق السداد` / `مدفوع جزئياً`) in the header badge—not `مدفوع بالكامل`—and see accurate status reflection whenever `paid_amount > 0` in ERPNext.

**Why this priority**: Showing `مدفوع بالكامل` on an unpaid appointment (`0 EGP` paid, `50 EGP` due) misleads staff during failed collections and desk audits.

**Independent Test**: Render `FinancialPaymentControl` with `mode="collection"`, `netAmount=50`, `initialSnapshot={{ paidAmount: 0, paymentStatus: 'Unpaid', ... }}`, and `customPaidAmount` defaulting to `50`; assert the header badge displays `غير مدفوع (مستحق)` (not `مدفوع بالكامل`) and the helper pill clearly communicates projected post-collection balance (`سيتم إغلاق الحساب بالكامل بعد تأكيد الاستلام`). Separately test `getAppointmentsList()` mapping when `paid_amount: 50` and `custom_payment_status: 'Unpaid'` returns `Paid` (with partial reconciliation for `0 < paid_amount < netAmount`).

**Acceptance Scenarios**:

1. **Given** `FinancialPaymentControl` opens in `mode="collection"` for an `Unpaid` `50 EGP` appointment prefilled with `50` in the input box, **When** inspecting the modal before submitting, **Then** the header status badge reflects `initialSnapshot` (`Unpaid` -> `غير مدفوع (مستحق)` in amber) rather than `calculatedStatus` from the unsubmitted input box.
2. **Given** `projectedRemaining === 0` in `collection` mode, **When** the amount helper pill renders next to the amount input, **Then** it renders distinct projected wording from `src/copy/appointments.ts` clarifying completion occurs *after* confirming collection (not implying it is already settled).
3. **Given** an ERPNext `Patient Appointment` has `paid_amount >= netAmount` (settled directly in ERPNext Desk) while `custom_payment_status` was still `'Unpaid'`, **When** `getAppointmentsList()` transforms the record, **Then** `paymentStatus` resolves to `'Paid'` (or `'Partially Paid'` if `0 < paid_amount < netAmount`) without masking unpaid states when `paid_amount === 0`.

---

### Edge Cases

- **Egyptian Summer Time (DST, UTC+3)**: Between `00:00` and `02:59 AM` Cairo (`21:00Z`–`23:59Z`), `getClinicToday()` and the clinic date offset helper must still resolve using `Africa/Cairo` IANA rules (`Intl.DateTimeFormat`), not a fixed `+02:00` offset.
- **Partial Pre-Payment Before Modal Open**: In `collection` mode when `previouslyPaid = 20` and `netAmount = 50` (`remainingDue = 30`), header badge shows `مدفوع جزئياً` (not `مدفوع بالكامل`) even when input defaults to `30`.
- **Zero-Fee / Free Visit**: When `netAmount === 0` or `paymentOption === 'free'`, booking does not invoke `collectAppointmentPaymentAction()`, returns `paidAmount: 0`, and header displays `مجاني (إعادة)`.
- **Sibling Date Helper**: `shiftClinicDate` / `addClinicDays` must anchor to `12:00:00Z` when stepping calendar days so DST spring-forward / fall-back 23h/25h days never skip or duplicate a calendar day.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/lib/timezone.ts` MUST expose a deterministic DST-safe clinic calendar day arithmetic helper (e.g., `addClinicDays(days: number, fromDate?: Date | string | number | null, timeZone?: string): string`) anchored to midday UTC (`T12:00:00Z`) after resolving `getClinicToday()`.
- **FR-002**: `collectAppointmentPaymentAction()` (`src/actions/admin.ts`), `recordClinicPaymentAction()` (`src/actions/admin.ts`), and `invoiceUnbilledAppointmentAction()` (`src/actions/financial.ts`) MUST resolve all `posting_date`, `due_date`, and `reference_date` values via `getClinicToday()`, pass `set_posting_time: 1` when issuing backdated unbilled invoices in `invoiceUnbilledAppointmentAction()`, and eliminate any silent hardcoded numeric fee fallback (`200`).
- **FR-003**: Sibling billing and entitlement paths — `recordPayment()` and `recordDigitalCheckoutInvoice()` (`src/modules/billing/service.ts`), `issueRefund()` (`src/modules/billing/refund.ts`), `createPatientPackageEntitlementAction()` (`src/actions/catalog.ts`), `getCustomerPurchasedItems()` (`src/lib/erpnext/services.ts`), and directory date preset/stepping (`tomorrow`, `week`, step day) in `src/components/admin/AppointmentsDirectory.tsx` — MUST replace `new Date().toISOString().split('T')[0]` with `getClinicToday()` / `addClinicDays()`. Out-of-scope scheduling/branch-`058` modules (`appointments/` day-status) and non-billing webhook filenames remain excluded.
- **FR-004**: `collectAppointmentPaymentAction()`, `getPatientQuickCardDataAction()` (`src/actions/admin.ts`), and `invoiceUnbilledAppointmentAction()` (`src/actions/financial.ts`) MUST fetch the target `Patient Appointment` with `{ revalidate: 0 }`, and `receptionBookAppointmentAction()` MUST call `revalidateTag('doctype-appointment', { expire: 0 })` after updating appointment financial fields.
- **FR-005**: `receptionBookAppointmentAction()` (`src/actions/admin.ts`) MUST reconcile its return payload with `collectAppointmentPaymentAction()`: on collection failure (or outer financial `PUT` throw), it MUST return `paidAmount: 0`, recalculate `financialSnapshot` via `calculateAppointmentFinancials({ ..., paidAmount: 0 })` (preserving `'Free'`/`'Insurance'`/`'Unpaid'`), and return non-empty `paymentWarning`; on success, it MUST merge `payRes.receipt`.
- **FR-006**: `BookingSuccessView.tsx`, `QuickAppointmentDialog.tsx`, and `QuickBookingForm.tsx` MUST carry `paymentWarning?: string` on `BookingSuccessData`, forward actual `res.paidAmount` and `res.financialSnapshot` (fixing `QuickBookingForm`'s hardcoded `effectiveFee` override), and render a prominent payment failure warning alert with directory review/collection CTA sourced from centralized `ar`/`en` copy (`src/copy/appointments.ts`).
- **FR-007**: `FinancialPaymentControl.tsx` in `mode === 'collection'` MUST compute its header status badge strictly from persisted state (`initialSnapshot?.paymentStatus` or derived from `previouslyPaid` vs `netAmount`), never from the unsubmitted `customPaidAmount` input field.
- **FR-008**: `src/copy/appointments.ts` MUST provide distinct localized copy in **both** `APPOINTMENTS_COPY.ar` and `APPOINTMENTS_COPY.en` for the collection-mode projected zero-balance preview pill and reception booking payment-warning banner (zero inline hardcoded copy per Constitution Principle II).
- **FR-009**: `getAppointmentsList()` (`src/modules/admin/appointment-desk.ts`) MUST reconcile stale `'Unpaid'` `custom_payment_status` values when `rec.paid_amount > 0` via `calculateAppointmentFinancials` (resolving `'Paid'`, `'Partially Paid'`, or `'Insurance'` accurately) without hiding legitimate `Unpaid` appointments when `paid_amount === 0`.

### Key Entities

- **BookingSuccessData** (`src/components/admin/BookingSuccessView.tsx`): Reception booking confirmation state extended with `paymentWarning?: string` reflecting real persisted `paidAmount` and `financialSnapshot`.
- **AppointmentFinancialSnapshot** (`src/modules/billing/types.ts`): Authoritative persisted fee, discount, paid amount, remaining balance, and `FinancialPaymentStatus`.

---

## 4. Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Collecting or invoicing an appointment payment while system UTC clock is `22:05Z` (`00:05 AM Africa/Cairo`) sends identical Cairo `posting_date`, `due_date`, and `reference_date` (`YYYY-MM-DD`) matching `getClinicToday()` and zero `new Date().toISOString().split('T')[0]` calls remain in billing/appointment payment paths.
- **SC-002**: Simulating a `collectAppointmentPaymentAction()` failure during reception booking returns `paidAmount === 0`, `paymentStatus === 'Unpaid'`, and displays the exact `paymentWarning` banner visibly in both `QuickAppointmentDialog` and `QuickBookingForm` / `BookingSuccessView`.
- **SC-003**: Opening `FinancialPaymentControl` (`mode="collection"`) for an unpaid (`0` paid) or partially paid (`>0` and `<netAmount` paid) appointment renders the header badge matching persisted state (`غير مدفوع (مستحق)` or `مدفوع جزئياً`) — never `مدفوع بالكامل`.
- **SC-004**: Full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero warnings or errors.
