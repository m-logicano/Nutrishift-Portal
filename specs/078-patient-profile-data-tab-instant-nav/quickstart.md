# Quickstart Validation Guide: Patient Profile Data Tab Separation & Instant Navigation

**Feature**: `078-patient-profile-data-tab-instant-nav`  
**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Data Model**: [data-model.md](data-model.md) | **Contracts**: [contracts/patient-profile-routing.contract.ts](contracts/patient-profile-routing.contract.ts)

---

## Automated Verification

### 1. Run Targeted Unit & Route-Isolation Tests

```bash
pnpm test src/app/admin/patients/[id]/__tests__/patient-routes.test.ts src/components/admin/patients/__tests__/PatientFullDossierCards.test.tsx src/lib/patients/patient-profile-metrics.test.ts
```

**Expected Outcomes**:
- `AdminPatientDetailLayout` renders all 8 nested links (`البيانات`, `المواعيد`, `المستندات`, `التقييمات الطبية`, `المؤشرات الحيوية`, `قياسات InBody`, `الفواتير والمدفوعات`, `سجل التدقيق`) with zero `?tab=` queries and fetches only `getPatientProfile`.
- `AdminPatientDataPage` (`/admin/patients/[id]`) fetches **only** `getPatientProfile` (zero `getPatientAppointments` or cross-ledger calls) and renders the full patient dossier.
- `AdminPatientAppointmentsPage` (`/admin/patients/[id]/appointments`) fetches appointments and renders Visit KPIs + Appointments timeline without overfetching sibling ledgers.

### 2. Run Lint, Type-Check & Production Build

```bash
pnpm exec eslint "src/app/admin/patients/[id]/page.tsx" "src/app/admin/patients/[id]/appointments/page.tsx" "src/app/admin/patients/[id]/loading.tsx" "src/app/admin/patients/[id]/__tests__/patient-routes.test.ts" src/components/admin/patients/PatientProfileNav.tsx src/components/admin/patients/PatientFullDossierCards.tsx src/config/diagnostics.ts src/copy/diagnostics.ar.ts src/copy/diagnostics.en.ts next.config.ts
pnpm type-check
pnpm build
```

---

## Manual End-to-End Walkthrough

1. Open `/admin/patients` and click any patient row/name.
2. Confirm `/admin/patients/[id]` loads with Tab 1 **`البيانات`** active, showing only the 4 full patient data cards in a balanced 2-column grid.
3. Click Tab 2 **`المواعيد`** (`/admin/patients/[id]/appointments`) → confirm the 4-card Visit KPI strip + Appointments timeline appear cleanly with zero scroll jump.
4. Click across `المستندات`, `التقييمات الطبية`, `المؤشرات الحيوية`, `قياسات InBody`, `الفواتير والمدفوعات`, and `سجل التدقيق`, then click back to `البيانات` and `المواعيد` → verify transitions are instant from the prefetched Client Router Cache (and show the `loading.tsx` skeleton immediately on cold transitions instead of freezing).
