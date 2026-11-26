# Quickstart Validation: 083-patient-assessments-tabbed-filters

**Feature**: Patient Clinical Assessments 3 Tabbed View Modes & Filters Toolbar  
**Date**: 2026-11-19  
**Status**: Ready for Validation  

---

## 1. Prerequisites & Setup

Ensure dependencies are installed and test database / mocks are available:
```bash
pnpm install
```

---

## 2. Automated Test Scenarios

### Test Suite 1: Pure Vitals & Trajectory Calculation Utility
```bash
pnpm test src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts
```
**Expected Outcome**:
- Verifies chronological ordering of assessments.
- Correctly computes `deltaPreviousKg` and `deltaBaselineKg`.
- Verifies WHO BMI classification thresholds (`<18.5`, `18.5-24.9`, `25-29.9`, `30-34.9`, etc.).
- Verifies form title and platform resolution fallback.

### Test Suite 2: Assessment Filter Toolbar & Search Logic
```bash
pnpm test src/components/admin/patients/assessments/__tests__/PatientAssessmentsToolbar.test.ts
```
**Expected Outcome**:
- Typing search query filters records by title, notes, ID, and appointment ID.
- Selecting assessment type dropdown filters records correctly.
- Toggling "Alerts only" restricts to records with clinical flags.
- Clicking "Reset filters" restores the full list.

### Test Suite 3: 3-Mode Tabbed View Rendering & Peek Dialog
```bash
pnpm test src/components/admin/patients/assessments/__tests__/PatientAssessmentsPanel.test.ts
```
**Expected Outcome**:
- Tab switcher smoothly toggles between `cards`, `ledger`, and `timeline`.
- Card view expands answers accordion on click.
- Ledger view opens `AssessmentPeekDialog` on inspect button click.
- Empty states display informative messages when list is empty or filters yield 0 results.

---

## 3. End-to-End Verification Gate

Run full repository quality gates:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
All four checks must pass with zero errors.
