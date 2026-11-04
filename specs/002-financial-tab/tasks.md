# Tasks: Integrated Financial Controls — Appointments & Queue (`002-financial-tab`)

**Input**: Design documents from `specs/002-financial-tab/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/`, ERPNext custom fields (T000)  
**Tests**: `test/admin-financial-controls.test.ts` (Vitest)  
**Organization**: Tasks are grouped by phase; parallel tasks are marked `[P]`; user story coverage is marked `[US1]`/`[US2]`/`[US3]`.

---

## Phase 0: ERPNext Schema Prerequisites

**Purpose**: Verify and provision all ERPNext backend accounts, payment mode mappings, and `Patient Appointment` custom fields that all financial write operations depend on.

- [X] T000 [Live Execution] Provision & synchronize custom financial fields on `Patient Appointment` doctype via `scripts/erpnext-finance/04-create-appointment-custom-fields.js --execute`:
  - `custom_fee_gross` (Currency)
  - `custom_discount_type` (Select: `none, percent, fixed`)
  - `custom_discount_value` (Float)
  - `custom_discount_amount` (Currency)
  - `custom_net_amount` (Currency)
  - `custom_payment_status` (Select: `Paid, Partially Paid, Unpaid, Insurance, Free, Refunded`)
  - `custom_payment_mode` (Select: `Cash, Credit Card, Vodafone Cash, InstaPay, Bank Transfer, Insurance`)
  - `billing_item` (Link → Item)
  - Documented in `specs/002-financial-tab/erpnext-customizations.md`.

- [X] T000b [Live Execution] Provision core ERPNext Chart of Accounts & Modes of Payment via `scripts/erpnext-finance/01-initial-financial-setup.js --execute`:
  - Operating Bank: `1210 - Banque Misr Operating Account - NS`
  - Clearing Accounts: `1220 - POS Card Clearing`, `1230 - InstaPay Clearing`, `1240 - Vodafone Cash Smart Wallet`
  - Modes of Payment mapped: `Credit Card`, `InstaPay`, `Vodafone Cash`, `Cash`
  - Income Accounts: `4115 - In-Clinic Consultation Fees`, `4125 - Follow-up Fees`, `4130 - InBody Fees`, `4140 - Package Subscriptions`
  - Liabilities: `2170 - Deferred Nutrition Package Revenue`, `2115 - Doctor Accruals Payable`
  - Primary POS Profile: `Main Reception Desk - Nutrishift`

**Checkpoint**: ERPNext fields & financial accounts confirmed active → implementation verified.

---

## Phase 1: Foundational (Blocking Prerequisites)

**Purpose**: Domain types, Zod schemas, extended billing module, and test harness. All subsequent phases depend on this.

- [X] T001 Extend `src/modules/billing/types.ts` with new domain interfaces and enums:
  - `PaymentMode` union (`Cash | Credit Card | Card | Vodafone Cash | InstaPay | Bank Transfer | Insurance | Package`)
  - `FinancialPaymentStatus` union (`Paid | Partially Paid | Unpaid | Insurance | Free | Refunded`)
  - `AppointmentFinancialSnapshot` interface (`billingItemCode`, `billingItemName`, `grossFee`, `discountType`, `discountValue`, `discountAmount`, `netAmount`, `paidAmount`, `balance`, `paymentStatus`, `paymentMode`, `refSalesInvoice`)
  - `CollectAppointmentPaymentSchema` Zod schema (validated input for `collectAppointmentPaymentAction`)
  - `PatientQuickCardData` interface (patient profile + appointment + invoices merged)

- [X] T001b Implement revenue & payment mode resolution helpers in `src/modules/billing/service.ts`:
  - `resolveIncomeAccount(itemCode)`: maps consultation, revisit, InBody, and package items to accounts `4115`, `4125`, `4130`, `4140`
  - `resolveModeOfPayment(mode)`: maps portal modes to ERPNext documents (`Credit Card`, `InstaPay`, `Vodafone Cash`, `Cash`, `Wire Transfer`)

- [X] T002 Extend `src/modules/admin/appointment-desk.ts` — add financial snapshot fields to `TodayAppointmentItem`:
  - `grossFee`, `discountAmount`, `netAmount`, `paymentStatus`, `paymentMode`, `refSalesInvoice`
  - Map from ERPNext `custom_*` fields in the existing query

- [X] T003 Setup unit test harness in `test/admin-financial-controls.test.ts`:
  - Mock ERPNext client and Redis
  - Seed helpers for discount calculation, financial status transitions
  - Skeleton test blocks for each user story (initially `it.todo(...)`)

**Checkpoint**: Types, schemas, and test harness ready → user story implementation can begin.

---

## Phase 2: Reusable `FinancialPaymentControl` Component (Hard Dependency)

**Purpose**: Build the core reusable financial subform before any view integrations. This unblocks US1, US2, and US3 in parallel.

> [!IMPORTANT]
> This component **must be complete** before T008, T011, T016, T019 (view integrations) can begin.

- [X] T004 [US1][US2][US3] Create `src/components/admin/FinancialPaymentControl.tsx`:
  - **`mode: 'creation' | 'collection'`** prop controls behavior:
    - `creation`: inline form section, outputs values via `onChange(snapshot)`, no server action called, paid amount optional
    - `collection`: self-contained modal form, calls `collectAppointmentPaymentAction` on submit, paid amount required
  - Renders: Gross fee display, discount input (% toggle ↔ fixed EGP), net amount calculation (live), payment mode selector (5 modes), paid amount input, remaining balance
  - Conditional insurance sub-section when `paymentMode === 'Insurance'`: `insuranceCompany` selector (from `custom_insurance_*` fields), `copayAmount`, `claimReference`
  - Free/zero-fee mode: disables payment inputs and sets status to `Free` automatically
  - Full RTL layout, Arabic labels, Tailwind v4 classes, Radix UI primitives
  - Keyboard accessible, `aria-label` on all interactive elements

- [X] T005 [P] Add unit tests for `FinancialPaymentControl` in `test/admin-financial-controls.test.ts`:
  - Discount calculation: percent → fixed conversion, net = gross − discount
  - Balance: balance = net − paid (partial payment case)
  - Free mode: paid amount disabled when gross = 0
  - Insurance sub-section visibility toggle

**Checkpoint**: `FinancialPaymentControl` verified → view integrations can begin.

---

## Phase 3: Server Actions

**Purpose**: Backend actions for payment collection and patient quick card data fetch.

- [X] T006 Implement `collectAppointmentPaymentAction` in `src/actions/admin.ts`:
  - `'use server'` directive
  - `requireStaff('admin', 'receptionist')` guard
  - Validate input with `CollectPaymentInput` Zod schema
  - Acquire Redis idempotency lock: `payment:${appointmentId}:${amountCents}:${mode}`
  - Create or update ERPNext Sales Invoice (if `ref_sales_invoice` absent, create new; else update outstanding)
  - Create ERPNext Payment Entry (`docstatus = 1`, `payment_type = 'Receive'`, linked to Sales Invoice)
  - Patch appointment `custom_*` fields and `paid_amount` in ERPNext
  - Emit `logAudit` entry
  - `revalidatePath('/admin/appointments')`, `revalidatePath('/admin/queue')`, `revalidatePath('/admin/dashboard')`
  - Return `{ success, receipt: AppointmentFinancialSnapshot, salesInvoiceName }`

- [X] T007 [P] Implement `getPatientQuickCardDataAction` in `src/actions/admin.ts`:
  - `'use server'` directive, `requireStaff('admin', 'receptionist', 'nurse')` guard
  - **MUST use `Promise.all([...])` for all 3 ERPNext calls** (patient profile + appointment + invoices)
  - Returns `PatientQuickCardData` (patient identity, insurance info, active appointment snapshot, invoice history, lifetime outstanding balance)
  - Target: action resolves in < 100ms (SC-002)

- [X] T008 [P] Add unit and integration tests for server actions in `test/admin-financial-controls.test.ts`:
  - `collectAppointmentPaymentAction`: idempotency lock prevents duplicate Payment Entry, ERPNext payload shape validated
  - `getPatientQuickCardDataAction`: all 3 ERPNext calls fired concurrently (assert via mock call order)
  - Auth guard: non-staff caller receives 403

**Checkpoint**: Server actions tested → UI integration can begin.

---

## Phase 4: User Story 1 — Financial Integration in Appointment Creation (Priority: P1)

**Goal**: `QuickBookingForm` and `QuickAppointmentDialog` include `FinancialPaymentControl` in creation mode; booking success view shows financial receipt voucher.

**Independent Test**: Create appointment with 500 EGP fee, 10% discount (net 450), Cash payment. Assert: appointment created, financial snapshot correct, ERPNext Sales Invoice + Payment Entry exist, booking success view shows receipt.

- [X] T009 [P] [US1] Add unit tests for US1 in `test/admin-financial-controls.test.ts`:
  - Booking with discount produces correct net amount
  - "Unpaid / Settle at Desk" booking skips Payment Entry creation
  - Insurance booking captures co-pay and skips Payment Entry for claim portion

- [X] T010 [US1] Integrate `FinancialPaymentControl` (mode=`creation`) into `src/components/admin/QuickBookingForm.tsx`:
  - Mount in the last step of the wizard before confirmation
  - Pass `grossFee` from selected service pricing
  - Collect financial snapshot from `onChange`, include in `receptionBookAppointmentAction` payload

- [X] T011 [P] [US1] Integrate `FinancialPaymentControl` (mode=`creation`) into `src/components/admin/QuickAppointmentDialog.tsx`:
  - Same pattern as T010, adapted for the dialog layout (less vertical space — use compact variant)

- [X] T012 [US1] Extend `receptionBookAppointmentAction` in `src/actions/admin.ts` to accept and persist the financial snapshot:
  - Write `custom_fee_gross`, `custom_discount_amount`, `custom_net_amount`, `custom_payment_status`, `custom_payment_mode` to ERPNext appointment on booking
  - If `paymentStatus === 'Paid'`, call `collectAppointmentPaymentAction` internally (or inline the Payment Entry creation)
  - If `paymentStatus === 'Unpaid'`, skip Payment Entry; create Sales Invoice in draft or submitted-unpaid state

- [X] T013 [US1] Update `src/components/admin/BookingSuccessView.tsx` to display financial receipt voucher:
  - Show: Service, Gross fee, Discount applied, Net amount, Paid amount, Remaining balance, Payment mode
  - Styled as a receipt card (monospace numbers, print-safe CSS)
  - "Print Receipt" button triggers `window.print()` (FR-009)

**Checkpoint**: Appointment creation with full financial capture is functional.

---

## Phase 5: User Story 2 — Financial Visibility in Appointments Directory (Priority: P1)

**Goal**: `AppointmentsDirectory` shows financial status badges per appointment; in-place "Collect Payment" drawer uses `FinancialPaymentControl` in collection mode.

**Independent Test**: Filter by "Unpaid". Click badge → payment modal pre-filled with 500 EGP → select "Card / POS" → confirm → badge updates to "Paid", ERPNext Payment Entry created.

- [X] T014 [P] [US2] Add unit tests for US2 in `test/admin-financial-controls.test.ts`:
  - Badge color mapping: Paid → green, Partially Paid → blue, Unpaid → amber, Insurance → purple
  - Filter chip correctly reduces visible rows

- [X] T015 [US2] Update `src/components/admin/AppointmentsDirectory.tsx`:
  - Add financial status badge column (Paid/Unpaid/Partially Paid/Insurance/Free) with color coding
  - Add payment status filter tabs: `All | Paid | Unpaid / Due | Insurance`
  - Add "تحصيل رسوم" action button on unpaid/partial rows
  - Clicking badge or action opens `FinancialPaymentControl` in `collection` mode (in a Radix Dialog or Sheet)
  - On successful payment, optimistically update badge + trigger `revalidatePath`

**Checkpoint**: Appointments Directory has full financial visibility and in-place settlement.

---

## Phase 6: User Story 3 — Queue View Patient Quick Card (Priority: P1)

**Goal**: Patient names in `LiveQueueBoard` are clickable buttons → `PatientQuickCardModal` opens with identity, clinical controls, and financial widget.

**Independent Test**: Click "سارة أحمد" in queue → modal opens <100ms → shows fee 500 EGP due → click "تحصيل الرسوم الآن" → collect 500 EGP → modal shows "مدفوع بالكامل" → queue card updates without page reload.

### 6a — Patient Name Interactivity

- [X] T016 [US3] Update `src/components/admin/LiveQueueBoard.tsx`:
  - Make patient name a `<button>` element with `onClick`, `onKeyDown` (Enter/Space), `aria-label="عرض بطاقة المريض: {name}"`, and `cursor-pointer` / hover highlight styles
  - Track `selectedPatientId` and `selectedAppointmentId` in local state to pass to modal

### 6b — `PatientQuickCardModal` — Shell & Patient Header

- [X] T017 [US3] Create `src/components/admin/PatientQuickCardModal.tsx` — **Part A: Modal shell + patient header**:
  - Radix UI `Dialog` (full-screen on mobile, large centered on desktop)
  - Calls `getPatientQuickCardDataAction` on open; shows skeleton loader during fetch
  - Renders: Name, MRN/ID, Egyptian phone with WhatsApp button, Age, Gender, Subscription Tier badge, Insurance badge (company + policy)
  - "فتح الملف الكامل" link → `/admin/patients/[id]`

### 6c — `PatientQuickCardModal` — Clinical Queue Controllers

- [X] T018 [P] [US3] **Part B: Clinical queue controllers** in `PatientQuickCardModal.tsx`:
  - "إدخال لغرفة الكشف" (Admit) — transitions status to `In Progress`
  - "إنهاء الكشف" (Finish) — transitions status to `Completed`
  - "تسجيل غياب" (No-Show) — transitions to `No Show`
  - "إعادة للانتظار" (Requeue) — transitions back to `Scheduled`
  - Reuses existing queue status update actions; disables buttons based on current status

### 6d — `PatientQuickCardModal` — Financial Widget

- [X] T019 [US3] **Part C: Financial widget** in `PatientQuickCardModal.tsx`:
  - Embeds `FinancialPaymentControl` in `collection` mode pre-loaded with `AppointmentFinancialSnapshot`
  - Shows current visit: service, gross, discount, net, paid, remaining balance
  - Active "تحصيل الرسوم الآن" button if balance > 0; disabled / green checkmark if Paid
  - On payment success: update modal financial state locally (no full reload), show "مدفوع بالكامل ✓"

### 6e — `PatientQuickCardModal` — Lifetime Stats & Debt Alert

- [X] T020 [P] [US3] **Part D: Lifetime stats & debt alert** in `PatientQuickCardModal.tsx`:
  - Lifetime stats bar: total visits, lifetime spending, last visit date
  - If `lifetimeOutstandingBalance > 0`: amber alert banner — "يوجد مديونية سابقة مستحقة: [amount] ج.م"
  - Recent invoices list (last 3) with status badges and amounts

### 6f — Tests

- [X] T021 [P] [US3] Add unit tests for US3 in `test/admin-financial-controls.test.ts`:
  - Patient name is a button element with correct aria-label
  - `PatientQuickCardModal` shows skeleton on load, renders data on resolve
  - Debt alert renders only when `lifetimeOutstandingBalance > 0`
  - Financial status updates locally after successful `collectAppointmentPaymentAction`

**Checkpoint**: All 3 user stories functional — full financial integration across appointment creation, directory, and queue.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Accessibility, responsive refinements, regression tests, and end-to-end validation.

- [X] T022 [P] Add accessibility labels and keyboard focus traps across all new components:
  - `FinancialPaymentControl`: all inputs have `id` + `htmlFor`, payment mode selector is keyboard navigable
  - `PatientQuickCardModal`: focus trap on open, `Escape` closes, `aria-modal="true"`, `role="dialog"`
  - Financial badges in `AppointmentsDirectory`: `aria-label` describes status + amount

- [X] T023 [P] Responsive layout verification:
  - `FinancialPaymentControl` compact variant tested on 375px viewport (iPhone SE)
  - `PatientQuickCardModal` full-screen on mobile, stacked sections
  - `AppointmentsDirectory` badge column visible without horizontal scroll on 768px tablet

- [X] T024 Run regression test suites to verify zero regression:
  - `npm test -- test/admin-reception-booking.test.ts`
  - `npm test -- test/quick-appointment-dialog.test.ts`

- [X] T025 Run full feature test suite and E2E quickstart validation:
  - `npm test -- test/admin-financial-controls.test.ts`
  - Walk through all 5 scenarios in `specs/002-financial-tab/quickstart.md`

---

## Phase 8: Financial Extensions & Reconciliation (Next Steps)

**Purpose**: Shift closeout auditing, refund management, and cash drawer reconciliation.

- [ ] T026 Expose "استرداد المبلغ" Refund action in Appointment drawer for Admin role:
  - Calls `issueRefund` service (`src/modules/billing/refund.ts`)
  - Generates ERPNext Credit Note (`is_return = 1`) and refund Payment Entry (`payment_type = 'Pay'`)
  - Updates appointment `custom_payment_status` to `'Refunded'`

- [ ] T027 Daily Shift Closeout & POS Reconciliation View:
  - Wire `getDailyShiftSummaryAction` and `closeDailyShiftAction` from `src/actions/admin.ts`
  - UI for receptionist shift-end cash count comparing physical drawer with ERPNext POS ledger
  - Discrepancy flagging to `5212 - Round Off / Cash Shortage - NS`

> [!NOTE]
> The standalone `FinancialHubManager` comprehensive dashboard (defined in `financial-actions.contract.md`) is scheduled for a dedicated feature spec (`004-financial-hub-dashboard`) once front-desk appointment financial operations are actively processing live transactions.

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 0 (ERPNext schema) ──► Phase 1 (types/test harness) ──► Phase 2 (FinancialPaymentControl)
                                                                           │
                                              ┌────────────────────────────┤
                                              ▼                            ▼
                                       Phase 3 (server actions)    (no UI yet — proceed in parallel)
                                              │
                          ┌───────────────────┤───────────────────┐
                          ▼                   ▼                   ▼
                    Phase 4 (US1)       Phase 5 (US2)       Phase 6 (US3)
                          │                   │                   │
                          └───────────────────┴───────────────────┘
                                              │
                                       Phase 7 (Polish)
```

### Critical Dependency: `FinancialPaymentControl` (T004)

T004 **blocks**: T010, T011, T015, T019. Do not start these until T004 + T005 pass.

### User Story Dependencies

| Story | Can Start After |
|-------|----------------|
| US1 — Appointment Creation | T004 (FinancialPaymentControl) + T006 (collectPaymentAction) |
| US2 — Appointments Directory | T004 (FinancialPaymentControl) + T006 (collectPaymentAction) |
| US3 — Queue Patient Card | T004 (FinancialPaymentControl) + T006 + T007 (both server actions) |

---

## Parallel Opportunities

```bash
# Phase 1 Parallel:
T001: "Extend billing/types.ts"
T002: "Extend appointment-desk.ts"
T003: "Setup test harness"

# Phase 2 Parallel:
T005: "Unit tests for FinancialPaymentControl" (alongside T004 implementation)

# Phase 3 Parallel:
T006: "collectAppointmentPaymentAction"
T007: "getPatientQuickCardDataAction"
T008: "Server action tests"

# Phase 4 (US1) Parallel:
T009: "US1 unit tests"
T011: "QuickAppointmentDialog integration" (alongside T010)

# Phase 5 (US2) Parallel:
T014: "US2 unit tests"

# Phase 6 (US3) Parallel:
T018: "Clinical controllers" (alongside T017 shell)
T020: "Lifetime stats section" (alongside T019 financial widget)
T021: "US3 unit tests"

# Phase 7 Parallel:
T022: "Accessibility"
T023: "Responsive layout"
```

---

## Implementation Strategy

### MVP First (Phase 0 → Phase 3 → US1)
1. T000: Confirm ERPNext custom fields exist.
2. Phase 1: Types, schemas, test harness.
3. Phase 2: `FinancialPaymentControl` component.
4. Phase 3: `collectAppointmentPaymentAction` server action.
5. Phase 4 (US1): Integrate into `QuickBookingForm` + `BookingSuccessView`.
6. **STOP and VALIDATE**: Book an appointment with payment, verify ERPNext Payment Entry created.
7. Deliver US1 MVP.

### Incremental Delivery
1. Add **US2**: Financial badges + in-place payment in `AppointmentsDirectory`.
2. Add **US3**: `PatientQuickCardModal` in `LiveQueueBoard` (Parts A → D sequentially).
3. Run **Phase 7**: Accessibility, responsive polish, regression suite.
