# Feature Specification: 034 - Reception Fee Collection Modal Redesign

**Feature Branch**: `034-fee-collection-modal`  
**Created**: 2026-11-07  
**Status**: In Planning  
**Input**: User request: `"تحصيل الرسوم الآن" improve design of this modal /speckit-plan`

---

## 1. Overview & Context

In the Nutrishift Reception Console (`/admin/appointments`), clicking the **"تحصيل الرسوم الآن"** button (or the payment status pill) triggers an in-place payment collection dialog (`FinancialPaymentControl` in `collection` mode).

Currently, this modal exhibits several UX and aesthetic deficiencies:
1. **Cramped dialog geometry**: Wrapped inside a narrow `max-w-lg` (512px) container without dedicated modal headers or close (`X`) buttons.
2. **Visual clutter**: Nested boxes inside boxes with competing gradients and muted borders.
3. **Inefficient amount input**: Uses an unstyled HTML `<select>` dropdown crammed next to a number stepper in a tight flex layout.
4. **Poor ledger visibility**: Does not distinctly display the historical breakdown (Total Service Cost vs Already Paid vs Remaining Balance Due).
5. **Lack of payment method ergonomics**: Payment mode buttons are generic and do not adapt placeholders or helper hints to the chosen channel (e.g., InstaPay reference code vs POS card transaction).

This feature redesigns the modal into a sleek, modern, high-contrast clinical billing interface tailored for rapid, error-free front-desk reception operations.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 - Modern Reception Billing Modal Layout & Header (Priority: P1)

**Scenario**: Receptionist clicks "تحصيل الرسوم الآن" for patient "سارة أحمد" whose appointment status is "مستحق السداد".
- **Given** an appointment in the directory with unpaid or partially paid balance,
- **When** the receptionist clicks the fee collection button,
- **Then** the modal opens with a wider, spacious dialog container (`max-w-xl` or `max-w-2xl`) with backdrop blur,
- **And** the modal displays a dedicated header containing:
  - Patient full name (`text-lg font-bold text-slate-900`)
  - Patient ID badge with user icon
  - Current financial status badge (`مستحق السداد`, `مدفوع جزئياً`, etc.)
  - A clean dismiss button (`X`) in the top corner.

### User Story 2 - Distinct Financial Ledger & Balance Breakdown (Priority: P1)

**Scenario**: Receptionist reviews the financial state before collecting fees.
- **Given** an appointment with service fee 600 EGP and prior payment of 200 EGP,
- **When** the modal renders,
- **Then** it presents 3 distinct, high-clarity summary cards:
  1. **إجمالي تكلفة الخدمة** (Total Service Fee: 600 ج.م)
  2. **المسدد مسبقاً** (Already Paid: 200 ج.م)
  3. **المتبقي المطلوب** (Remaining Balance Due: 400 ج.م — highlighted as the primary metric in amber/emerald),
- **And** the collection amount input defaults automatically to the exact remaining balance (400 EGP).

### User Story 3 - Rapid Quick-Tap Amount Preset Chips (Priority: P1)

**Scenario**: Patient wants to pay full remaining balance or 50% down-payment.
- **Given** the payment amount collection section,
- **When** the receptionist views the amount selector,
- **Then** instead of a hidden dropdown, modern interactive preset chips are visible:
  - `[كامل المتبقي (400 ج.م)]`
  - `[النصف (200 ج.م)]`
  - `[25% (100 ج.م)]`
  - `[مبلغ مخصص]`
- **When** clicking any preset chip, the amount input updates immediately and recalculates the projected new balance.

### User Story 4 - Visual Tactile Payment Modes with Contextual Hints (Priority: P2)

**Scenario**: Receptionist chooses payment channel (e.g. InstaPay or Visa/POS).
- **Given** the payment method selection grid,
- **When** the operator toggles between channels (نقدي، فيزا / POS، إنستاباي، فودافون كاش، تحويل بنكي، تأمين طبي),
- **Then** the active button is highlighted with dedicated brand/theme colors and active check indicator,
- **And** the transaction reference input field contextually updates its placeholder and helper label (e.g., "أدخل كود تحويل إنستاباي" for InstaPay, "رقم إيصال ماكينة الدفع" for POS/Card).

### User Story 5 - High-Emphasis Action Bar & Error Handling (Priority: P1)

**Scenario**: Receptionist submits the collected amount.
- **Given** valid collection input (amount > 0),
- **When** clicking the primary action button "تأكيد تحصيل [X] ج.م",
- **Then** the button shows a loading state (`جاري تسجيل التحصيل...`),
- **And** on success, closes the modal, triggers a confirmation toast, and updates the row in the table optimistically and reactively,
- **And** on error, displays an explicit contextual alert (Fail Loud).

---

## 3. Requirements

### Functional Requirements
- **FR-001**: The modal container in `AppointmentsDirectory.tsx` MUST use a spacious dialog (`max-w-xl`, rounded-2xl, border-slate-200, shadow-2xl).
- **FR-002**: A prominent header component MUST render patient name, patient ID, appointment ID/context, payment status badge, and an accessible close button (`X`).
- **FR-003**: The component MUST calculate and display the 3-tier ledger: `إجمالي الرسوم`, `المسدد مسبقاً`, and `المتبقي المطلوب للتحصيل`.
- **FR-004**: Quick payment preset chips MUST replace the cramped `<select>` dropdown, offering one-click selection for Full Balance, 50%, 25%, and Custom.
- **FR-005**: Stepper buttons (`+50`, `-50`) and numeric input MUST remain available for fine-grained custom adjustments.
- **FR-006**: The reference number field MUST display contextual placeholders matched to the active `paymentMode`.
- **FR-007**: When `mode === 'creation'` (used in booking forms), existing creation behavior MUST continue functioning seamlessly without regressions.
- **FR-008**: All UI copy strings and labels MUST be located in centralized copy/i18n modules or exported constants (No Hardcoded Strings).

### Non-Functional Requirements
- **NFR-001**: Strict TypeScript with zero `any` usage.
- **NFR-002**: Mobile-responsive down to 360px viewport without horizontal scrolling or overlapping elements.
- **NFR-003**: All verification gates (`lint`, `type-check`, `test`) must pass cleanly.
