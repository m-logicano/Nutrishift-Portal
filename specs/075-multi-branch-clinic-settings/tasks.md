# Tasks: Multi-Branch Clinic Settings Architecture

**Feature Identifier**: `075-multi-branch-clinic-settings`  
**Target Release**: Nutrishift Clinic Portal v1.2  
**Date**: 2026-11-15  

---

## Phase 1: Setup & Domain Schemas

- [X] **T001**: Add `ExaminationRoomSchema`, `ClinicBranchSchema`, and `branches` array to `ClinicDefaultsSchema` in `src/modules/admin/clinic-settings.ts`. Eradicate legacy scalar `defaultClinicBranch` and add `getPrimaryBranch()` and `getActiveBranch()`.
- [X] **T002**: Add Arabic and English localization strings for branches management, branch form dialog, room types, and switcher tooltips in `src/copy/settings.ts` and `src/lib/i18n/dictionaries.ts`.
- [X] **T003**: Write unit tests in `src/modules/admin/__tests__/clinic-branches.test.ts` validating branch parsing, examination room types, and primary branch resolution.

---

## Phase 2: Server Actions & Persistence

- [X] **T004**: Implement `saveClinicBranchAction`, `deleteClinicBranchAction`, and `setActiveBranchAction` in `src/actions/branches.ts` matching contracts in `specs/075-multi-branch-clinic-settings/contracts/branch-settings.contract.ts`.
- [X] **T005**: Write unit tests in `src/actions/__tests__/branches-actions.test.ts` verifying fail-loud behavior, primary branch deletion protection, and cache revalidation.

---

## Phase 3: Settings Views Decoupling & Multi-Branch View

- [X] **T006**: Register `/admin/settings/branches` under `facility` group nav items in `src/components/admin/settings/SettingsNavTabs.tsx` and `src/components/admin/AdminSidebar.tsx`.
- [X] **T007**: Refactor `src/components/admin/settings/ClinicProfileForm.tsx` to decouple corporate/organization identity from local branch fields.
- [X] **T008**: Create Server Component route shell in `src/app/admin/settings/branches/page.tsx` with `requirePermission('admin:settings:general')`.
- [X] **T009**: Create `src/app/admin/settings/branches/views/BranchesManagementView.tsx` with responsive branch cards, KPI summary, and room badges.
- [X] **T010**: Create `src/app/admin/settings/branches/views/BranchFormDialog.tsx` with Radix Dialog for branch creation, schedule editing, and room management.

---

## Phase 4: Global Interactive Branch Switcher & Consumer Eradication

- [X] **T011**: Upgrade `AdminTopBarStartPills` in `src/components/admin/AdminTopBarContextPills.tsx` to an interactive dropdown switcher that allows staff to switch their active working branch via cookie persistence.
- [X] **T012**: Eradicate `defaultClinicBranch` across all 15+ consumer files (financial layouts, clinic-care, dashboard, appointments calendar, queue display, booking forms), replacing with explicit branch resolution.
- [X] **T013**: Fix silent fallback bug in `AppointmentsCalendarView.tsx` where doctor name/ID fell back to branch name.
- [X] **T014**: Delete dead legacy file `src/components/admin/ClinicSettingsForm.tsx`.

---

## Phase 5: Verification & Quality Gate

- [X] **T015**: Execute unit test suites for clinic branches, server actions, and all updated components (26/26 tests passed).
- [X] **T016**: Execute full type check (`pnpm type-check`) and verify 0 TypeScript errors.
