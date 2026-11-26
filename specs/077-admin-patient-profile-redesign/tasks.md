---
description: "Task list for Admin Full Patient Profile Redesign (Spec 077)"
---

# Tasks: Admin Full Patient Profile Redesign

**Input**: Design documents from `/specs/077-admin-patient-profile-redesign/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/patient-profile.contract.ts`, `quickstart.md`

---

## Phase 1: Foundational (Config, Bilingual Copy & Pure Domain Metrics)

- [X] T001 [P] Create centralized configuration constants, status buckets, thresholds, and routes in `src/config/patient-profile.ts`
- [X] T002 [P] Create canonical English copy dictionary and `PatientProfileCopy` type in `src/copy/patient-profile.en.ts`
- [X] T003 [P] Create strictly-typed Arabic copy dictionary in `src/copy/patient-profile.ar.ts`
- [X] T004 Write TDD unit tests for age, subscription expiry, visit KPIs, and clinical flags in `src/lib/patients/patient-profile-metrics.test.ts`
- [X] T005 Implement pure patient profile metrics helpers in `src/lib/patients/patient-profile-metrics.ts` and verify unit tests pass

---

## Phase 2: User Story 1 — Executive Clinical Header & Safety Awareness (Priority: P1)

- [X] T006 [P] [US1] Create interactive header quick-actions client widget (Copy Patient ID, WhatsApp, Call, Book Appointment, Upload Document) in `src/components/admin/patients/PatientProfileHeaderActions.tsx`
- [X] T007 [US1] Redesign shared server layout `src/app/admin/patients/[id]/layout.tsx` with Nutrishift forest-green hero card, monogram avatar, canonical `SubscriptionStatusBadge`, essential contact bar, and conditional Allergy Alert Banner (fetching only `getPatientProfile`)

---

## Phase 3: User Story 2 — Full Patient Data Dossier & Clinical KPI Summary (Priority: P1)

- [X] T008 [P] [US2] Write TDD unit tests for dossier cards (full data, self-pay state, family primary link) in `src/components/admin/patients/__tests__/PatientFullDossierCards.test.tsx`
- [X] T009 [P] [US2] Create 4-card KPI summary strip component in `src/components/admin/patients/PatientOverviewKpiStrip.tsx`
- [X] T010 [P] [US2] Create 4-card full ERPNext patient dossier widget in `src/components/admin/patients/PatientFullDossierCards.tsx`
- [X] T011 [US2] Upgrade visit timeline card design and empty state in `src/components/admin/patients/PatientAppointmentsList.tsx`
- [X] T012 [US2] Redesign default overview page `src/app/admin/patients/[id]/page.tsx` with KPI summary strip and 12-column Bento layout (Appointments + Full Dossier)

---

## Phase 4: User Story 3 — Refined Nested Section Navigation (Priority: P2)

- [X] T013 [US3] Upgrade visual hierarchy and active state styling in `src/components/admin/patients/PatientProfileNav.tsx` preserving all 7 nested App Router links without `?tab=`

---

## Phase 5: User Story 4 — Visual Cohesion Across Patient Sub-Routes (Priority: P3)

- [X] T014 [P] [US4] Harmonize card framing, metadata badges, and empty state in `src/components/admin/patients/PatientDocumentsGrid.tsx`
- [X] T015 [P] [US4] Harmonize card framing, table contrast, and empty state in `src/components/admin/patients/PatientVitalsTable.tsx`
- [X] T016 [P] [US4] Harmonize card framing, totals/status hierarchy, and empty state in `src/components/admin/patients/PatientInvoicesList.tsx`
- [X] T017 [P] [US4] Harmonize card framing, table readability, and empty state in `src/components/admin/patients/PatientAuditLogTable.tsx`
- [X] T018 [P] [US4] Harmonize card framing, assessment rows, and empty states in `src/app/admin/patients/[id]/assessments/page.tsx`

---

## Phase 6: Verification & Quality Gate

- [X] T019 Extend and verify route-isolation, allergy banner, and full-dossier assertions in `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts`
- [X] T020 Run full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and confirm zero errors/warnings
