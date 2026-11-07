# Tasks: Reorganization of General Clinic Settings & Domain-Driven Views

**Input**: Design documents from `/specs/030-clinic-settings-reorg/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/clinic-settings.contract.ts`

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 = Clinic Profile, US2 = Waiting Room & Signage, US3 = Currencies, US4 = Booking Policies, US5 = Integrations & System, US6 = Navigation Hierarchy

---

## Phase 1: Setup & Foundational Schemas (Blocking Prerequisites)

- [x] T001 [P] Extend `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts` with `ClinicProfileSchema`, `BookingPoliciesSchema`, and `CurrencySettingsSchema`
- [x] T002 [P] Create bilingual Arabic/English copy dictionaries in `src/copy/settings.ts` for all settings domains and field labels
- [x] T003 Implement server actions in `src/actions/admin.ts` for domain updates: `updateClinicProfileAction`, `updateBookingPoliciesAction`, `updateCurrencySettingsAction`, `updateQueueDisplayAction`, `resyncClinicConfigAction`, and `getIntegrationsHealthAction`

---

## Phase 2: User Story 1 & 4 - Clinic Profile, Operating Hours & Booking Policies (Priority: P1/P2)

- [x] T004 [P] [US1] Create `src/components/admin/settings/ClinicProfileForm.tsx` (branding, logo/favicon, contact info, address, operating hours)
- [x] T005 [P] [US4] Create `src/components/admin/settings/BookingPoliciesForm.tsx` (intake defaults, appointment duration, slot intervals, cancellation/rescheduling horizons)
- [x] T006 [US1] Create route view `src/app/admin/settings/general/page.tsx` integrating `ClinicProfileForm` with server-side permission check
- [x] T007 [US4] Create route view `src/app/admin/settings/booking-policies/page.tsx` integrating `BookingPoliciesForm` with server-side permission check

---

## Phase 3: User Story 2 - Waiting Room & Digital Signage Studio (Priority: P1)

- [x] T008 [US2] Create `src/components/admin/settings/QueueSignageForm.tsx` combining queue timing telemetry, adaptive pacing multipliers, marquee ticker settings, and inline announcements CRUD table
- [x] T009 [US2] Create route view `src/app/admin/settings/queue-display/page.tsx` with `QueueSignageForm` and direct TV launcher button

---

## Phase 4: User Story 3 - Currencies & FX Rates Management (Priority: P2)

- [x] T010 [US3] Create `src/components/admin/settings/CurrenciesForm.tsx` for base currency, supported currencies, and FX rates table
- [x] T011 [US3] Create route view `src/app/admin/settings/currencies/page.tsx` with `CurrenciesForm` and links to catalog pricing

---

## Phase 5: User Story 5 - Integrations, Gateways & System Diagnostics (Priority: P3)

- [x] T012 [P] [US5] Create `src/components/admin/settings/IntegrationsHealthCard.tsx` displaying live connectivity status for ERPNext, Redis, and external providers
- [x] T013 [P] [US5] Create `src/components/admin/settings/SystemDiagnosticsCard.tsx` with read-only JSON Note schema inspector and cache purge action
- [x] T014 [US5] Create route view `src/app/admin/settings/integrations/page.tsx`
- [x] T015 [US5] Create route view `src/app/admin/settings/system/page.tsx`

---

## Phase 6: User Story 6 - Navigation Hierarchy & Sidebar Redesign (Priority: P1)

- [x] T016 [US6] Redesign `src/components/admin/settings/SettingsNavTabs.tsx` to group settings into 3 categorized pill badges:
  - 🏢 الهوية والتشغيل (`/general`, `/queue-display`, `/booking-policies`, `/currencies`)
  - 👥 الطاقم والصلاحيات (`/privileges`, `/staff`, `/holidays`)
  - 🔒 الأمان والتكاملات (`/audit`, `/integrations`, `/system`)
- [x] T017 [US6] Update `src/app/admin/settings/layout.tsx` to render the categorized header
- [x] T018 [US6] Update `src/app/admin/settings/page.tsx` to redirect cleanly to `/admin/settings/general`
- [x] T019 [US6] Update `src/components/admin/AdminSidebar.tsx` to structure settings submenu items into logical domains

---

## Phase 7: Verification & Quality Gate

- [x] T020 Create automated unit tests for settings schemas and server actions in `test/admin-settings-reorg.test.ts`
- [x] T021 Execute full quality gate: `pnpm lint && pnpm type-check && pnpm test`
