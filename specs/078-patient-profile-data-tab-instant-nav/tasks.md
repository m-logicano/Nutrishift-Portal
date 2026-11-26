---
description: "Task list for Patient Profile Data Tab Separation & Instant Navigation (Spec 078)"
---

# Tasks: Patient Profile Data Tab Separation & Instant Navigation

**Input**: Design documents from `/specs/078-patient-profile-data-tab-instant-nav/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/patient-profile-routing.contract.ts`, `quickstart.md`

---

## Phase 1: Foundational (Routes & Bilingual Copy)

- [X] T001 [P] Add `routes.patientAppointments(patientId)` to `src/config/diagnostics.ts`
- [X] T002 [P] Update `patientTabs` (`overview: 'Patient Data'`, add `appointments: 'Appointments'`) in `src/copy/diagnostics.en.ts`
- [X] T003 [P] Update `patientTabs` (`overview: 'البيانات'`, add `appointments: 'المواعيد'`) in `src/copy/diagnostics.ar.ts`

---

## Phase 2: User Stories 1 & 2 — Separate `البيانات` (Tab 1) and `المواعيد` (Tab 2)

- [X] T004 [P] [US1] Add `layout?: 'grid' | 'stack'` prop (2-column desktop grid default) to `src/components/admin/patients/PatientFullDossierCards.tsx`
- [X] T005 [US1] Refactor `src/app/admin/patients/[id]/page.tsx` into dedicated `البيانات` (Patient Full Data) route fetching only `getPatientProfile`
- [X] T006 [US2] Create dedicated `المواعيد` route `src/app/admin/patients/[id]/appointments/page.tsx` rendering `PatientOverviewKpiStrip` and full-width `PatientAppointmentsList`

---

## Phase 3: User Story 3 — Instant Nested-Route Tab Switching

- [X] T007 [P] [US3] Create clinical transition skeleton boundary in `src/app/admin/patients/[id]/loading.tsx`
- [X] T008 [P] [US3] Update `src/components/admin/patients/PatientProfileNav.tsx` with all 8 tabs (`البيانات` first, `المواعيد` second), `prefetch={true}`, and `scroll={false}`
- [X] T009 [P] [US3] Configure `experimental.staleTimes` (`dynamic: 30`, `static: 180`) in `next.config.ts`

---

## Phase 4: Verification & Quality Gate

- [X] T010 Update `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts` for all 8 routes and strict isolation of `page.tsx` vs `appointments/page.tsx`, then run targeted tests, ESLint, `pnpm type-check`, and `pnpm build`
