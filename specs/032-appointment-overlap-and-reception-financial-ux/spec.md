# Feature Specification: 032 - Appointment Overlap Resolution & Reception Financial UX Refinement

## 1. Overview & Context

When booking appointments through the front-desk reception console (`/admin/appointments?tab=booking`) or patient portal with customized service durations (such as Dr. Mahmoud's 15-minute new visit), ERPNext throws an API error `417: Not allowed, cannot overlap appointment HLC-APP-XXXXX`.

Additionally, the reception desk booking wizard and financial transactions control widget require UI and ergonomic refinements:
- Spacing around "ملخص الحجز والتأكيد الفوري" (Invoice Summary Card).
- Vertical breathing room under section labels such as "توقيت التحصيل وحالة السداد:".
- Modern redesign of the discount / scholarship selection row ("تطبيق خصم أو منحة:").
- Updating the service fee tag from "قيمة الخدمة: X ج.م" to "المبلغ المطلوب دفعه: X ج.م" with increased prominence and readability.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 (P1): Non-Overlapping Custom-Duration Appointment Booking in ERPNext
**Scenario**: Receptionist books an appointment with Dr. Mahmoud starting at `10:30` for a 15-minute service (`new_visit`), where an adjacent appointment (`HLC-APP-2026-00032`) starts at `10:45`.
- **Given** an existing appointment running from `10:45` to `11:15` for the doctor,
- **When** the operator books a 15-minute appointment starting at `10:30`,
- **Then** the booking succeeds without overlap errors in ERPNext,
- **And** ERPNext records `appointment_datetime = 10:30:00` and `appointment_end_datetime = 10:45:00` with `duration = 15`.

### User Story 2 (P2): Booking Summary Spacing Refinement
**Scenario**: Operator views the booking console with a selected service and slot.
- **Given** valid service and slot selections,
- **When** the "ملخص الحجز والتأكيد الفوري" summary card is displayed,
- **Then** generous top and bottom margins (`mt-8 mb-6`) separate it from the preceding slot grid and following submission action, with improved internal hierarchy.

### User Story 3 (P2): Financial Section Label Spacing
**Scenario**: Operator manages payment timing and financial status.
- **Given** the "المعاملات المالية و التحصيل" card is open,
- **When** viewing labels like "توقيت التحصيل وحالة السداد:" and "طريقة الدفع:",
- **Then** there is adequate bottom spacing (`mb-4` or `mb-5`) preventing visual crowding with the interactive options below.

### User Story 4 (P2): Modern Discount & Grant Selection Row
**Scenario**: Operator applies a discount or grant to an appointment.
- **Given** the discount selection row "تطبيق خصم أو منحة:",
- **When** viewed on both mobile and desktop screens,
- **Then** it renders as a modern segmented pill group with clean active/inactive styling, rounded corners, icons, and appropriate bottom spacing (`mb-4`).

### User Story 5 (P2): Service Fee Tag Text & Prominence
**Scenario**: Operator inspects the net payable amount in the payment collection section.
- **Given** the payment amount input row,
- **When** the net amount badge is rendered,
- **Then** the badge displays "المبلغ المطلوب دفعه: {amount} ج.م" instead of "قيمة الخدمة: {amount} ج.م", with larger typography (`text-xs sm:text-sm font-extrabold`) and enhanced contrast.

---

## 3. Functional Requirements

- **FR-001**: The system MUST dynamically resolve or ensure an ERPNext `Appointment Type` matching the booking's exact effective duration (e.g. `Nutrition Consultation - 15m` with `default_duration = 15`, `Nutrition Consultation - 20m` with `default_duration = 20`, or `Nutrition Consultation` for 30m) so Frappe's `set_appointment_datetime()` computes the exact non-overlapping end datetime.
- **FR-002**: In `getBookedIntervals`, the practitioner ID filter MUST strictly use the canonical ERPNext practitioner document name (`practitioner.name`) rather than unnormalized slugs.
- **FR-003**: The invoice summary card in `QuickBookingForm.tsx` MUST include generous top and bottom spacing (`mt-8 mb-6`) to prevent crowding.
- **FR-004**: All section labels in `FinancialPaymentControl.tsx` MUST have increased bottom margin (`mb-4` instead of `mb-1` or `mb-3`) to maintain visual clarity.
- **FR-005**: The discount row in `FinancialPaymentControl.tsx` MUST use a modern segmented pill design with smooth active indicator states and `mb-4` spacing.
- **FR-006**: The net payable badge in `FinancialPaymentControl.tsx` MUST be labeled "المبلغ المطلوب دفعه: {netAmount} ج.م" and styled with larger font size and clear badge boundaries.

---

## 4. Non-Functional Requirements & Governance

- **Fail Loud**: Any failure communicating with ERPNext or creating appointment types must throw explicit domain exceptions.
- **No Hardcoded Values**: All labels and copy MUST come from copy dictionaries or configuration constants.
- **Non-Destructive Integration**: No schema alterations to ERPNext core DocTypes. Use standard ERPNext `Appointment Type` records with standard `default_duration` field.
- **Quality Gate**: Verification gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors.
