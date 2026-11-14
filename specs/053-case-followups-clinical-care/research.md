# Research & Architectural Decisions: Clinical Case Follow-ups & Multi-Channel Care Hub

**Feature**: `053-case-followups-clinical-care`  
**Date**: 2026-11-11  

---

## 1. Decision: Canonical Modality Enum (`'online-care'` vs `'physical-clinic'`)

### Context
Appointments in NutriShift belong to one of two clinical delivery modes:
1. Remote video consultations, Fillout intake, and digital nutrition plans.
2. In-person clinic visits, branch-based examinations, on-site measurements, and clinic diet plan delivery.

Legacy code intermittently used `'Telehealth'`, which caused confusion and did not align with customer or clinical staff terminology.

### Decision
Define the canonical TypeScript domain union:
```typescript
export type CareModality = 'online-care' | 'physical-clinic';
```
In the infrastructure adapter layer (`erpnext-care.gateway.ts`):
- Map `'online-care'` $\leftrightarrow$ ERPNext `custom_modality: 'Telehealth'` (or `'online-care'`).
- Map `'physical-clinic'` $\leftrightarrow$ ERPNext `custom_modality: 'In-Clinic'` (or `'physical-clinic'`).

### Rationale
- High semantic clarity: "online-care" and "physical-clinic" are self-explanatory and descriptive.
- Future-proof: Easily extensible to `'home-visit'` or `'corporate-onsite'` without ambiguity.
- Non-destructive to ERPNext: Upstream MariaDB database columns and legacy rows remain fully supported via adapter translation.

### Alternatives Evaluated
- `modality: 'online' | 'clinic'`: Rejected because `'online-care'` matches the exact folder structure and terminology requested by the business.
- Keeping `'Telehealth'`: Rejected as an anti-pattern that creates domain confusion for doctors and Arabic-speaking staff.

---

## 2. Decision: Information Architecture & Routing (Option A: Modular Top-Level Hubs)

### Context
We evaluated two routing options:
- **Option A (Modular Top-Level Hubs)**: `/admin/online-care/*`, `/admin/clinic-care/*`, `/admin/vitals/*`.
- **Option B (Nested under `/admin/care/`)**: `/admin/care/online/*`, `/admin/care/clinic/*`, `/admin/care/vitals/*`.

### Decision
Adopt **Option A**:
- `/admin/online-care` (Online Care Hub with `/sessions`, `/assessments`, `/plans`).
- `/admin/clinic-care` (Physical Clinic Hub with `/sessions`, `/assessments`, `/plans`).
- `/admin/vitals` (Vitals & Measurements Ledger).

In the sidebar navigation (`AdminSidebar.tsx` and `MobileNavDrawer.tsx`):
- Introduce a new top-level group `caseFollowups` ("متابعة الحالات" / "Case Follow-ups") positioned directly below `dailyOps` ("العمليات والاستقبال").

### Rationale
- **Zero Breaking Changes**: `/admin/online-care` bookmarks, tests, and deep links continue working without deprecation shims or redirects (`engineering-principles.md §4`).
- **Clean Parallelism**: `/admin/online-care` and `/admin/clinic-care` provide symmetrical, focused workspaces for online vs. in-clinic practitioners.
- **Nested Routes over Query Tabs**: Each sub-view (`sessions`, `assessments`, `plans`) is a real Next.js nested route, allowing bookmarking, independent streaming, and side-by-side comparison (`architectural-errors-log.md #001`).

---

## 3. Decision: Centralized Vitals & Measurements Engine

### Context
Vitals and anthropometric measurements were previously isolated inside single-patient detail pages (`/admin/patients/[id]`), requiring clinicians to open individual files to check progress, InBody scans, or cardiovascular risk indicators.

### Decision
Create `/admin/vitals` as a cross-patient, facility-wide clinical ledger:
- Backed by ERPNext `Vital Signs` DocType.
- Integrated with `computeClinicalMetrics()` from `src/modules/clinical/formulas.ts` for automated calculation of:
  - WHO BMI Classification (`Underweight`, `Normal`, `Overweight`, `Obesity Class I-III`).
  - Waist-to-Height Ratio (WHtR) risk (`Normal < 0.5`, `Elevated 0.5-0.59`, `High Risk >= 0.6`).
  - Mifflin-St Jeor Basal Metabolic Rate (BMR) and recommended caloric deficit target.
- Include a slide-over `QuickVitalsEntryDrawer` for fast measurement entry during active consultations.
- Support direct links to InBody PDF reports stored in the clinical file vault.

### Rationale
- Prevents clinical oversight of high-risk patients.
- Allows receptionists, nurses, or dietitians to log measurements in seconds without navigating through complex medical record sub-menus.

---

## 4. Decision: Purge Mock Data & Fail Loud (`engineering-principles.md §1`)

### Context
`src/actions/online-care.ts` contained hardcoded mock objects (e.g., `'ياسمين محمود السعيد'`, `'أحمد فؤاد الشريف'`) returned when queries failed, and caught errors with `console.warn('...approved locally')`.

### Decision
- Completely remove all mock/fallback arrays.
- Return real query results from ERPNext/MariaDB; if no records exist, return an empty array `[]` so the UI renders canonical `<EmptyState />`.
- When an API call fails, return typed `{ success: false, error: string }` and log the complete failure context using `console.error`.
- Replace hardcoded `actor: 'admin'` with authenticated staff identity extracted from `requireStaff()`.

### Rationale
- Strict compliance with Constitution Principle I (Fail Loud).
- Prevents ghost records from appearing in production environments.
