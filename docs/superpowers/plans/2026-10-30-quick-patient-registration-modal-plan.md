# Enterprise Multi-Tab Quick Patient Registration Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the cramped, single-column quick patient dialog with a high-efficiency multi-tab modal featuring Egyptian phone validation, bidirectional Age-DOB calculation, pre-selected Female gender pill toggle, insurance profile capture, and robust ERPNext data persistence.

**Architecture:** Client-side Radix Dialog + Radix Tabs (`@radix-ui/react-tabs`) with inline Arabic validation and `noValidate` form suppression. Allows 5-second quick-submit directly from Tab 1 (Identity & Core Demographics) while supporting optional enriched tabs (Address, Insurance & Referral). Backend Server Action (`createWalkInPatientAction`) validates with Zod, checks staff authorization, and forwards all demographic and insurance attributes to ERPNext via `syncMemberWithERPNext`.

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS, `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, Lucide React, Vitest.

**Spec:** [`docs/superpowers/specs/2026-10-30-quick-patient-registration-modal-design.md`](file:///c:/wamp64/www/Nutrishift-Portal/docs/superpowers/specs/2026-10-30-quick-patient-registration-modal-design.md)

## Global Constraints

- Pre-select **أنثى (Female)** as the default gender pill toggle in the UI.
- Never trigger browser native HTML5 validation tooltips (form MUST have `noValidate`).
- Maintain 5-second walk-in speed: Tab 1 validation alone MUST enable the primary submission button.
- Do not collect Blood Group (removed as per user instructions).
- Keep backward compatibility for `SelectedPatient` interface so `QuickBookingForm` and `PatientSearchCombobox` continue to function without disruption.

## Review Focus

1. Phone sanitization: input with spaces, dashes, or country codes (`+20`) is cleaned down to standard 11-digit Egyptian format (`010...`, `011...`, `012...`, `015...`).
2. Bidirectional Age-DOB: setting age to 30 sets birth year to `currentYear - 30`; setting birth date to `1995-05-10` updates age to computed completed years.
3. Gender persistence: `Female` must be persisted to ERPNext `Patient.sex` as `'Female'`, resolving the bug where `sex` was previously hardcoded to `'Other'`.
4. Empty Tab 2 & 3 submission: submitting with only Tab 1 filled successfully creates the patient without validation failure or schema rejection.
5. Auto-generated email: when walk-in patient lacks an email, deterministic fallback `010xxxxxxxx@portal.nutri-shift.com` is generated and assigned.

---

### Task 1: ERPNext Schema & Types Extension

**Files:**
- Modify: `src/lib/erpnext/types.ts`
- Test: `test/quick-patient-types.test.ts`

**Interfaces:**
- Produces:
  - Extended `PatientDocSchema` with `custom_insurance_company`, `custom_insurance_policy_no`, `custom_insurance_code`, `custom_insurance_plan`, `custom_insurance_expiry`, `custom_job_company`, `custom_referral_source`.
  - `CreateWalkInPatientInputSchema`: Zod schema validating incoming patient creation data.
  - `CreateWalkInPatientInput`: TypeScript type inferred from the schema.

- [ ] **Step 1: Write the failing test**
Create `test/quick-patient-types.test.ts` asserting that `CreateWalkInPatientInputSchema` validates standard input, defaults gender to `'Female'`, and permits optional insurance fields.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/quick-patient-types.test.ts`
Expected: FAIL (schema/types not exported).

- [ ] **Step 3: Implement types and schema in `src/lib/erpnext/types.ts`**
Export `CreateWalkInPatientInputSchema` and update `PatientDocSchema` to include insurance custom fields and optional `dob`/`sex`.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/quick-patient-types.test.ts`
Expected: PASS.

---

### Task 2: Backend Sync Service & Server Action Integration

**Files:**
- Modify: `src/lib/erpnext/services.ts`
- Modify: `src/actions/admin.ts`
- Test: `test/quick-patient-action.test.ts`

**Interfaces:**
- Consumes: `CreateWalkInPatientInput` from Task 1.
- Produces:
  - Updated `syncMemberWithERPNext({ email, name, phone, sex, dob, insurance... })` which correctly applies `sex` and `dob` to ERPNext `Patient` creation instead of hardcoded `'Other'`.
  - Enhanced `createWalkInPatientAction(input: CreateWalkInPatientInput)` accepting and forwarding demographics & insurance fields.

- [ ] **Step 1: Write the failing test**
Create `test/quick-patient-action.test.ts` testing that `syncMemberWithERPNext` builds the correct ERPNext `Patient` payload with `sex: 'Female'`, `dob`, and insurance attributes.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/quick-patient-action.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `syncMemberWithERPNext` in `src/lib/erpnext/services.ts`**
Add `sex?: 'Male' | 'Female' | 'Other'`, `dob?: string`, and optional insurance parameters to `syncMemberWithERPNext`. Pass `sex || 'Female'` into the ERPNext `Patient` creation payload.

- [ ] **Step 4: Update `createWalkInPatientAction` in `src/actions/admin.ts`**
Accept the full `CreateWalkInPatientInput` and forward `sex`, `dob`, and insurance fields to `syncMemberWithERPNext`.

- [ ] **Step 5: Run test to verify it passes**
Run: `npx vitest run test/quick-patient-action.test.ts`
Expected: PASS.

---

### Task 3: Multi-Tab Radix Dialog UI Component

**Files:**
- Modify: `src/components/admin/QuickPatientCreateDialog.tsx`
- Test: `test/quick-patient-dialog-helpers.test.ts`

**Interfaces:**
- Consumes: `createWalkInPatientAction` from Task 2.
- Produces:
  - Updated `<QuickPatientCreateDialog />` client component with 3 tabs:
    - Tab 1: **البيانات الأساسية** (Name, Phone, Age <-> DOB bidirectional sync, Female pre-selected toggle).
    - Tab 2: **العنوان والتواصل** (Email fallback, Egyptian governorates/cities, Street address).
    - Tab 3: **التأمين والتصنيف** (Insurance Company, Card Number, Insurance Code, Plan, Expiry Date, Employer, Referral Source).
  - Quick-Submit footer button ("تسجيل المريض") enabled as soon as Tab 1 requirements are satisfied.
  - `noValidate` on the form with custom inline Arabic validation banners.

- [ ] **Step 1: Write test for age-dob and phone validation helpers**
Create `test/quick-patient-dialog-helpers.test.ts` verifying Egyptian phone formatting and age <-> DOB calculation logic.

- [ ] **Step 2: Run test to verify it fails**
Run: `npx vitest run test/quick-patient-dialog-helpers.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement helper utilities & rewrite `QuickPatientCreateDialog.tsx`**
Implement the multi-tab Radix modal with clean RTL styling, female pre-selected pill toggle, bidirectional age-dob sync, and `noValidate` form handling.

- [ ] **Step 4: Run test to verify it passes**
Run: `npx vitest run test/quick-patient-dialog-helpers.test.ts`
Expected: PASS.

---

### Task 4: End-to-End Integration & Regression Verification

**Files:**
- Verify: `src/components/admin/QuickBookingForm.tsx`
- Verify: `src/components/admin/PatientSearchCombobox.tsx`
- Test: `test/admin-patient-directory.test.ts`

- [ ] **Step 1: Run complete test suite**
Run: `npx vitest run`
Expected: ALL PASS.

- [ ] **Step 2: Verify TypeScript types across portal**
Run: `npx tsc --noEmit`
Expected: Clean compilation with 0 errors.
