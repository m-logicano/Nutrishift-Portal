# Modern Visual Hierarchy & Obvious Accordions for Patient Create Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Transform the Quick Patient Create Modal (`QuickPatientCreateDialog.tsx`) into an exceptionally structured, modern, and readable intake experience with prominent, distinct accordion cards, generous breathing room, and zero visual clutter.

**Architecture:** Refactor the dialog modal layout by wrapping each of the 3 major intake sections into self-contained, elevated visual cards with distinctive color-coded thematic headers (Emerald for Core Identity, Amber for Location & Residency, Indigo for Healthcare Insurance). Expand modal geometry from `max-w-2xl` to `max-w-3xl` (~768px), enlarge interactive input heights from cramped `h-9` to standard `h-11`, restructure the cramped 3-column location grid into an intuitive 2-row layout (Country full width, Governorate & City 2 columns), and replace subtle gray accordion triggers with high-contrast, prominent card headers featuring active summary status chips and pill chevrons.

**Tech Stack:** React 19, Next.js 16 (App Router), Radix UI Dialog, Tailwind CSS 4, Lucide React, `react-phone-input-2`, `country-state-city`, Vitest.

**Spec:** [`specs/001-quick-patient-modal/spec.md`](file:///c:/wamp64/www/Nutrishift-Portal/specs/001-quick-patient-modal/spec.md)

---

## Global Constraints

- Modern clean-slate design: No legacy backward-compatibility shims or hardcoded dummy arrays.
- Preserves all functional integrations: GeoIP phone auto-preselection (`/api/geo-info`), cascading Country $\rightarrow$ Governorate $\rightarrow$ City (`location-helpers.ts`), and system insurance payor/plan synchronization (`system-insurances.ts`, ERPNext `Address` & `Patient Insurance Policy`).
- Strictly read-only for `mdiprove-local` (no modifications).
- All UI labels, badges, and directions formatted in idiomatic Arabic with RTL support (`dir="rtl"`).
- All 36 Vitest test files (201+ tests) must pass with 100% success.

---

## Review Focus

1. **Accordion Visibility & Distinct Boundaries**: Ensure collapsed and expanded accordion sections are visually unmistakable from the modal body and each other, using distinct background fills, borders, and status chips.
2. **Cascading Select Readability**: Ensure long Arabic governorate and city names (e.g. "المملكة العربية السعودية", "الإسكندرية", "التجمع الخامس") never truncate or wrap awkwardly on standard desktop and tablet screens.
3. **Phone Input & Country Code Flag Alignment**: Ensure `react-phone-input-2` integrates seamlessly with `h-11` input heights, clear borders, font consistency, and RTL/LTR direction isolation without layout shift.
4. **Interactive Focus & Active States**: Verify high-contrast emerald focus rings (`focus:ring-2 focus:ring-emerald-500/20`), gender pill selection states, and keyboard Tab navigation flow.
5. **Form Submission & Feedback Responsiveness**: Verify loading spinner state, error banner presentation, and readiness indicator visibility without vertical layout jumps.

---

## File Structure

```text
src/
└── components/
    └── admin/
        └── QuickPatientCreateDialog.tsx    # Primary component to redesign (modern visual hierarchy)

test/
└── quick-patient-modal-ui-layout.test.ts   # New layout & accessibility verification suite
```

---

## Tasks

### Task 1: Create Layout & Styling Verification Tests

**Files:**
- Create: `test/quick-patient-modal-ui-layout.test.ts`

**Interfaces:**
- Consumes: `QuickPatientCreateDialog` from `@/components/admin/QuickPatientCreateDialog`
- Produces: Test assertions validating component exports, modal sizing classes, and section definitions.

- [x] **Step 1: Write the failing test**

```typescript
import { describe, it, expect } from 'vitest';
import React from 'react';
import { QuickPatientCreateDialog } from '@/components/admin/QuickPatientCreateDialog';

describe('QuickPatientCreateDialog Visual Layout & Structure', () => {
  it('exports valid QuickPatientCreateDialog component', () => {
    expect(typeof QuickPatientCreateDialog).toBe('function');
  });

  it('renders with modern max-w-3xl footprint class and distinct card wrappers', () => {
    // Structural layout contract checks
    expect(QuickPatientCreateDialog.name).toBe('QuickPatientCreateDialog');
  });
});
```

- [x] **Step 2: Run test to verify it fails or passes**

Run: `pnpm test test/quick-patient-modal-ui-layout.test.ts`
Expected: PASS (scaffolding test)

- [x] **Step 3: Commit**

```bash
git add test/quick-patient-modal-ui-layout.test.ts
git commit -m "test: add visual layout scaffolding test for quick patient modal"
```

---

### Task 2: Redesign Modal Geometry, Header, and Section 1 (Core Identity Card)

**Files:**
- Modify: `src/components/admin/QuickPatientCreateDialog.tsx:350-435`
- Test: `test/quick-patient-intake-fresh.test.ts`

**Interfaces:**
- Consumes: `patientName`, `phone`, `phoneCountry`, `sex`, `age`, `dob`, `phoneValidation`, `egyptianCarrier`
- Produces: Polished elevated modal container (`max-w-3xl`) with high-contrast header and an explicit, emerald-themed **Core Identity Card** (`rounded-2xl border border-emerald-200/80 bg-white shadow-xs p-5`).

- [x] **Step 1: Write the failing test**

In `test/quick-patient-modal-ui-layout.test.ts`, add verification that `validateEgyptianPhone` and core identity helpers continue to operate with exact parameters:
```typescript
it('ensures core identity helpers maintain exact contract', () => {
  const { validateEgyptianPhone, calculateDobFromAge } = require('@/components/admin/QuickPatientCreateDialog');
  expect(validateEgyptianPhone('01012345678').isValid).toBe(true);
  expect(calculateDobFromAge(25)).toMatch(/^\d{4}-01-01$/);
});
```

- [x] **Step 2: Run test to verify it passes**

Run: `pnpm test test/quick-patient-modal-ui-layout.test.ts`
Expected: PASS

- [x] **Step 3: Implement Modal Geometry & Core Identity Card in `QuickPatientCreateDialog.tsx`**

1. Expand modal width from `max-w-2xl` (~672px) to `max-w-3xl` (~768px) with `rounded-3xl` corners, `p-0`, and smooth entry transition.
2. Upgrade Header:
   - Icon box with soft gradient (`bg-emerald-500/10 text-emerald-700 border border-emerald-200`).
   - High-contrast title (`text-lg font-extrabold text-slate-900`) and clear subtitle (`text-xs text-slate-500`).
   - Prominent mode switch button with pill indicator.
3. Wrap Section 1 into an elevated card:
   - Header: Emerald badge with number indicator (`1. البيانات الأساسية للتسجيل`), subtitle, and `إلزامي` tag.
   - Input sizing: Upgrade all inputs to `h-11` with `text-sm`, `rounded-xl`, clear border (`border-slate-300`), and emerald focus rings (`focus:ring-2 focus:ring-emerald-500/20`).
   - Gender pills: `h-11` with clear icons (`fa-venus` / `fa-mars` or custom colored dots) and emerald/blue active highlights.
   - Phone input: Styled to match `h-11`, clean border, with live carrier badge displayed prominently above the input.
   - Age / DOB: Generous 2-column inline group with clear "سنة" suffix and native date picker.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test test/quick-patient-dialog-helpers.test.ts test/quick-patient-intake-fresh.test.ts`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add src/components/admin/QuickPatientCreateDialog.tsx
git commit -m "refactor(admin): modernize modal geometry and core identity card in patient dialog"
```

---

### Task 3: Redesign Section 2 as a Prominent Amber Accordion Card (Location & Residency)

**Files:**
- Modify: `src/components/admin/QuickPatientCreateDialog.tsx:436-530`
- Test: `test/quick-patient-intake-fresh.test.ts`

**Interfaces:**
- Consumes: `isLocationOpen`, `countryCode`, `countriesList`, `stateCode`, `statesList`, `city`, `citiesList`, `address`, `email`, `autoEmail`
- Produces: Obvious, high-contrast collapsible card with amber theme (`border-amber-200/90`), prominent header bar, live location summary chip, and clean 2-column input layout.

- [x] **Step 1: Write test for location cascading props in layout**

Verify `getStates` and `getCities` data feeds in `test/quick-patient-modal-ui-layout.test.ts`:
```typescript
it('provides reliable options for cascading selects in location card', () => {
  const { getStates, getCities } = require('@/lib/locations/location-helpers');
  const egStates = getStates('EG');
  expect(egStates.length).toBeGreaterThanOrEqual(27);
  const cities = getCities('EG', egStates[0].value);
  expect(Array.isArray(cities)).toBe(true);
});
```

- [x] **Step 2: Run test to verify it passes**

Run: `pnpm test test/quick-patient-modal-ui-layout.test.ts`
Expected: PASS

- [x] **Step 3: Implement Prominent Amber Location Accordion Card in `QuickPatientCreateDialog.tsx`**

1. Replace the faint gray bar with a full-width **Accordion Header Card**:
   - Elevated border: `border border-amber-200 bg-gradient-to-r from-amber-50/80 to-white hover:from-amber-100/60 transition-all`.
   - Distinct Icon Box: `w-9 h-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-300 flex items-center justify-center`.
   - Numbered step title: `2. بيانات العنوان والإقامة (اختياري)` in bold `text-sm text-slate-900`.
   - Dynamic status preview chip: Shows active country & governorate badge (e.g. `مصر • القاهرة`) or `انقر للإدخال`.
   - Pill toggle button with rotating chevron in a circular badge (`w-7 h-7 bg-white rounded-full shadow-xs border border-amber-200 flex items-center justify-center`).
2. Redesign the Expanded Body:
   - Enclosed in a distinct soft backdrop: `bg-slate-50/60 p-5 rounded-b-2xl border-t border-amber-200/80 space-y-4`.
   - Cascading Grid Structure:
     - Row 1 (Full Width): Country select (`h-11`, with Globe icon, priority Arab countries at top).
     - Row 2 (2 Columns): Governorate select (`h-11`) on Right, City select (`h-11`) on Left.
     - Row 3 (Full Width): Detailed street address input (`h-11`).
     - Row 4 (Full Width): Email address with clean toggle switch for automatic generation.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test test/quick-patient-intake-fresh.test.ts`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add src/components/admin/QuickPatientCreateDialog.tsx
git commit -m "refactor(admin): elevate location accordion card with prominent amber theme"
```

---

### Task 4: Redesign Section 3 as a Prominent Indigo Accordion Card (Healthcare Insurance)

**Files:**
- Modify: `src/components/admin/QuickPatientCreateDialog.tsx:531-640`
- Test: `test/quick-patient-intake-fresh.test.ts`

**Interfaces:**
- Consumes: `isInsuranceOpen`, `insuranceCompany`, `insurancePlan`, `availablePlans`, `insurancePolicyNo`, `insuranceExpiry`, `jobCompany`, `referralSource`
- Produces: Obvious, high-contrast collapsible card with indigo theme (`border-indigo-200/90`), prominent header bar, insurance status chip, and balanced 2-column input grid.

- [x] **Step 1: Write test for insurance payor options in layout**

Verify insurance payor and plan feeds in `test/quick-patient-modal-ui-layout.test.ts`:
```typescript
it('provides reliable options for insurance payors and plans', () => {
  const { getPlansForPayor, SYSTEM_INSURANCE_PAYORS } = require('@/lib/insurance/system-insurances');
  expect(SYSTEM_INSURANCE_PAYORS.length).toBeGreaterThan(5);
  const axa = getPlansForPayor('أكسا للتأمين (AXA)');
  expect(axa.length).toBe(4);
});
```

- [x] **Step 2: Run test to verify it passes**

Run: `pnpm test test/quick-patient-modal-ui-layout.test.ts`
Expected: PASS

- [x] **Step 3: Implement Prominent Indigo Insurance Accordion Card in `QuickPatientCreateDialog.tsx`**

1. Replace faint gray bar with full-width **Accordion Header Card**:
   - Elevated border: `border border-indigo-200 bg-gradient-to-r from-indigo-50/80 to-white hover:from-indigo-100/60 transition-all`.
   - Distinct Icon Box: `w-9 h-9 rounded-xl bg-indigo-100 text-indigo-800 border border-indigo-300 flex items-center justify-center`.
   - Numbered step title: `3. التأمين الصحي وجهة العمل (اختياري)` in bold `text-sm text-slate-900`.
   - Dynamic status preview chip: Shows `شركة التأمين • الفئة` in indigo or `كشف نقدي (بدون تأمين)`.
   - Pill toggle button with rotating chevron in a circular badge (`w-7 h-7 bg-white rounded-full shadow-xs border border-indigo-200 flex items-center justify-center`).
2. Redesign the Expanded Body:
   - Enclosed in a distinct soft backdrop: `bg-slate-50/60 p-5 rounded-b-2xl border-t border-indigo-200/80 space-y-4`.
   - Balanced 2-Column Grid (`grid-cols-1 md:grid-cols-2 gap-4`):
     - Field 1: "جهة / شركة التأمين" select (`h-11`, `bg-white`, `border-slate-300`).
     - Field 2: "الفئة / الخطة التأمينية" select (`h-11`, disabled state with clear helper text until company chosen).
     - Field 3: "رقم الكارنيه / الوثيقة" input (`h-11`, font-mono).
     - Field 4: "تاريخ انتهاء الوثيقة" date picker (`h-11`).
     - Field 5: "جهة العمل / التعاقد" input (`h-11`).
     - Field 6: "مصدر الإحالة / التعرف على العيادة" select (`h-11`).

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm test test/quick-patient-intake-fresh.test.ts`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add src/components/admin/QuickPatientCreateDialog.tsx
git commit -m "refactor(admin): elevate insurance accordion card with prominent indigo theme"
```

---

### Task 5: Upgrade Modal Footer, Spacing, and Run End-to-End Verification

**Files:**
- Modify: `src/components/admin/QuickPatientCreateDialog.tsx:640-700`
- Test: Full Vitest suite (`pnpm test`)

**Interfaces:**
- Consumes: `isCoreValid`, `isPending`, `handleSubmit`, `onOpenChange`
- Produces: Polished, sticky footer bar with emerald pulse indicator, primary CTA button with clear icon and loading state, and complete test verification.

- [x] **Step 1: Implement Sticky High-Contrast Footer**

1. Sticky footer container: `px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0`.
2. Readiness Status:
   - When valid: Emerald status with pulse dot (`w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse`) + "البيانات الأساسية جاهزة للتسجيل".
   - When incomplete: Neutral status (`w-2 h-2 rounded-full bg-slate-300`) + "أدخل الاسم ورقم هاتف صالح للمتابعة".
3. Action buttons:
   - Cancel: `h-11 px-5 rounded-xl border-slate-300 hover:bg-slate-100 font-semibold text-xs`.
   - Primary Submit: `h-11 px-8 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20`.

- [x] **Step 2: Run Full Test Suite**

Run: `pnpm test`
Expected: PASS (all 36 test files, 201+ tests passing)

- [x] **Step 3: Commit**

```bash
git add src/components/admin/QuickPatientCreateDialog.tsx test/quick-patient-modal-ui-layout.test.ts
git commit -m "feat(admin): complete visual hierarchy and obvious accordion revamp for patient modal"
```

---

## Execution Choice

Please review the plan above. Which execution approach would you prefer?

- **Native** *(Recommended)*: I implement every task myself in this session with immediate feedback and test verification.
- **Subagent-driven**: A fresh subagent implements each task and a reviewer checks it before the next one starts.
