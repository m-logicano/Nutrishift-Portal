# Quickstart & Verification Guide: Feature 091

**Feature**: `091-schema-driven-assessment-rendering`  
**Date**: 2026-11-23

---

## 1. Prerequisites

- Next.js development server running (`pnpm dev` on port `3001`).
- MariaDB connection active with seeded assessment catalog (`nutrishift-food-recall-72h`, `evu5SnvQzaus`, `3-symptoms-complain-form`).
- Authenticated session as staff (`admin` or `dietitian`).

---

## 2. Validation Scenarios

### Scenario 1: Food Recall Review View (Resolving the Bug in the User's Screenshot)

1. Open `http://localhost:3001/admin/online-care/assessments/6e10913c-5487-4648-9538-46a797cf56fa` (the exact assessment from the screenshot).
2. **Verify Header**:
   - Title displays: `جدول الاسترجاع الغذائي لـ 72 ساعة | عيادات نيوترشيفت (72-Hour Food Recall)`.
   - Status badge displays: `Submitted` (or active status).
3. **Verify Clinical Telemetry Banner**:
   - The Food Recall telemetry banner displays: 72-Hour Scope, Recorded Days count, Cumulative Daily Calories, Protein / Carbs / Fat Macro Split Bar, and any identified defects / proposed swaps.
4. **Verify Categorized Schema Cards**:
   - Notice **ZERO blank intake cards** (no "البيانات الشخصية", no "تاريخ زيادة الوزن والنشاط البدني", no "العمليات السابقة").
   - Instead, the 3 categorized recall cards render:
     - `استدعاء وجبات اليوم الأول` (Day 1 Food Recall) showing breakfast, lunch, dinner text.
     - `استدعاء وجبات اليوم الثاني` (Day 2 Food Recall).
     - `استدعاء وجبات اليوم الثالث` (Day 3 Food Recall).
5. **Verify Actions**:
   - Staff can click **بدء المراجعة** (Mark In Review), **اعتماد التقييم** (Approve Assessment), or add **Staff Notes**.

---

### Scenario 2: Standard Intake Assessment Continuity (Zero Visual Regression)

1. Open any intake assessment on `/admin/online-care/assessments/[id]` (e.g. from `evu5SnvQzaus`).
2. Verify all 6 clinical categories render with identical clinical fields:
   - `البيانات الشخصية والديموغرافية` (Personal & Demographic Data)
   - `تاريخ زيادة الوزن والنشاط البدني` (Weight History & Physical Activity)
   - `التاريخ الصحي والإكلينيكي` (Medical & Clinical History)
   - `تفضيلات الأطعمة والمشروبات` (Food & Drink Preferences)
   - `العادات والنمط الغذائي` (Dietary Habits & Daily Routine)
   - `التاريخ الوراثي والعائلي` (Family & Genetic History)
3. Clinical alert badges for chronic diseases, medications, and allergies render accurately.

---

### Scenario 3: Symptoms Complaint Assessment

1. Open any symptoms assessment (`3-symptoms-complain-form`).
2. Verify the `الأعراض والشكاوى الإكلينيكية الرئيسية` category card renders with:
   - Reported symptoms (1, 2, 3)
   - Numeric severity scale chips (1-10 with emerald/amber/rose color grades)
   - Duration and triggers.

---

## 3. Automated Verification Gate

Run from repository root:

```bash
pnpm test src/views/admin/care/__tests__/AssessmentDetailView.test.tsx
pnpm lint
pnpm type-check
pnpm test
pnpm build
```
All commands must pass with zero errors.
