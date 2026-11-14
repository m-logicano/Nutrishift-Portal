# Implementation Plan: Fail-Loud Doctor Pricing, Duration Parity & Fallback Elimination

**Branch**: `051-fail-loud-doctor-pricing-duration`  
**Spec**: [spec.md](./spec.md)  
**Created**: 2026-11-11  
**Status**: Ready for Execution

---

## 1. Technical Context & Root Cause Analysis

### Architecture Overview
The Nutrishift Portal orchestrates appointment booking, queue management, and financial reconciliation between a Next.js 16 frontend and an ERPNext Healthcare v15 backend, using Redis for distributed locks and catalog overrides.

### Defects & Remediations
1. **Unpermitted Query Fields & Silent Fallback Degradation**:
   - `src/modules/admin/appointment-desk.ts:154` requests `custom_modality` and `custom_meeting_link` from `Patient Appointment`.
   - ERPNext throws HTTP 417 (`Field not permitted in query: custom_modality`).
   - The catch block executes a fallback query that strips `custom_fee_gross`, `custom_discount_amount`, `custom_net_amount`, and `custom_payment_status`.
   - **Fix**: Remove unprovisioned fields from query. If a query error occurs, fail loud with a diagnostic banner/error rather than silently stripping financial columns.
2. **Hardcoded `500` Fallbacks**:
   - `AppointmentsDirectory.tsx:1210-1215`, `PatientQuickCardModal.tsx:955`, `src/actions/admin.ts:1587`, and `QuickBookingForm.tsx:147` contain `?? 500`.
   - **Fix**: Remove all inline `500` fallbacks. Fees must resolve from the effective doctor customization or catalog item rate. If missing, fail loud and present an explicit review requirement.
3. **Double-Counting `paid_amount`**:
   - `bookAppointment` (`src/modules/appointments/application/book-appointment.action.ts:262`) pre-populates `paid_amount: multiServiceSnapshot.total_amount_egp` upon appointment creation.
   - When reception collects 200 EGP, `collectAppointmentPaymentAction` adds 200 to existing 200, resulting in `paid_amount: 400`.
   - **Fix**: In `bookAppointment`, set `paid_amount: 0` unless the appointment is already paid via online payment gateway.
4. **Duration Parity & Arabic Key Normalization**:
   - In `src/modules/catalog/domain/practitioner-customization-resolver.ts`, `normalizePractitionerKey` uses `/[^a-z0-9]/g`, which strips Arabic characters and converts `د. محمود مصطفى` to `""`.
   - **Fix**: Support Unicode letters (`\p{L}`) and Arabic characters in key normalization.
   - In ERPNext, Frappe's `duration` field has `fetch_from: "appointment_type.default_duration"` which resets duration to 30 min. Portal views and scheduling engines must preserve and display the effective customized duration (15 min).

---

## 2. Constitution Check

- [x] **Principle I: Fail Loud**: Prohibit silent catch blocks and degrading fallback queries in `appointment-desk.ts`.
- [x] **Principle II: No Hardcoded Values**: Strip all `?? 500` fallbacks from components and actions.
- [x] **Principle III: Plan Before Act**: Documented execution plan and tasks breakdown.
- [x] **Principle IV: Non-Destructive External Integration**: Use existing ERPNext custom fields (`custom_fee_gross`, etc.) without modifying core Frappe doctypes.
- [x] **Principle VI: Strict Type Safety**: No `any`, Zod boundary validation.
- [x] **Principle VII: Verification Gate**: Must pass `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## 3. Implementation Steps

1. **Phase 1: Query Sanitation & Fail-Loud Error Handling**
   - File: `src/modules/admin/appointment-desk.ts`
   - Only query supported fields from ERPNext. Remove `custom_modality` and `custom_meeting_link`.
   - Remove silent fallback query that drops financial fields. Surface explicit error on failure.
2. **Phase 2: Remove Hardcoded `500` Fallbacks & Dynamic Fee Resolution**
   - Files:
     - `src/components/admin/AppointmentsDirectory.tsx`
     - `src/components/admin/PatientQuickCardModal.tsx`
     - `src/components/admin/QuickBookingForm.tsx`
     - `src/actions/admin.ts`
   - Resolve service rates dynamically from doctor customization or catalog. If missing, flag as requiring financial review instead of inserting `500`.
3. **Phase 3: Prevent Payment Double-Counting**
   - File: `src/modules/appointments/application/book-appointment.action.ts`
   - Initialize `paid_amount: 0` for unpaid / reception bookings.
4. **Phase 4: Duration Parity & Unicode/Arabic Normalization**
   - File: `src/modules/catalog/domain/practitioner-customization-resolver.ts`
   - Support Unicode letters (`\p{L}`) and normalize Arabic doctor names properly.
   - File: `src/modules/admin/appointment-desk.ts`
   - Resolve effective duration inspecting doctor customizations when displaying appointments.
5. **Phase 5: Verification & End-to-End Testing**
   - Add unit tests for key normalization, fee resolution, and payment calculation.
   - Run verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
