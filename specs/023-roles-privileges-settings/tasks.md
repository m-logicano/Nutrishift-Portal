# Tasks: 023-roles-privileges-settings

**Input**: Design documents from `specs/023-roles-privileges-settings/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

Organization: Tasks are grouped by foundational phase and user stories to enable sequential, test-driven implementation.

---

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Maps task to User Story (US1, US2, US3, US4)

---

## Phase 1: Setup & Foundational (Domain Types, Config, Policy Engine)

**Purpose**: Core infrastructure that MUST be complete before user stories can be implemented.

- [X] T001 [P] Create typed permissions catalog & risk levels in `src/config/permissions.ts`
- [X] T002 [P] Create Arabic localization copy dictionary for permissions, roles, and settings in `src/copy/settings.ts`
- [X] T003 [P] Create Zod schemas and TypeScript models for permissions, role policies, and overrides in `src/modules/auth/domain/permissions.types.ts`
- [X] T004 [P] Create Zod schemas and TypeScript models for impersonation in `src/modules/auth/domain/impersonation.types.ts`
- [X] T005 Create role policy repository (ERPNext Note persistence + Redis caching) in `src/modules/auth/infrastructure/role-policy.repo.ts`
- [X] T006 Implement core policy engine with `hasPermission`, `requirePermission`, and `getEffectivePermissions` in `src/modules/auth/application/permission-engine.ts`
- [X] T007 Write unit tests for permission evaluation, role resolution, and fail-loud guards in `test/modules/auth/permissions.test.ts`

**Checkpoint**: Foundational policy engine verified with passing unit tests.

---

## Phase 2: User Story 1 - General Settings Navigation Hub & Sub-Routes (Priority: P1)

**Goal**: Elevate "الإعدادات العامة والتحكم" in `AdminSidebar.tsx` and establish the nested App Router layout and route shells.

- [X] T008 [US1] Update `src/components/admin/AdminSidebar.tsx` to elevate "الإعدادات العامة والتحكم" as a top-level category with nested sub-items
- [X] T009 [US1] Create General Settings sub-navigation layout in `src/app/admin/settings/layout.tsx`
- [X] T010 [US1] Refactor `src/app/admin/settings/page.tsx` to serve as the General Clinic Defaults & Operations view with strict server permission check
- [X] T011 [US1] Create route shell with server permission check for Privileges Matrix in `src/app/admin/settings/privileges/page.tsx`
- [X] T012 [US1] Create route shell with server permission check for Staff Roles in `src/app/admin/settings/staff/page.tsx`
- [X] T013 [US1] Create route shell with server permission check for Audit Log in `src/app/admin/settings/audit/page.tsx`

**Checkpoint**: User Story 1 navigation hub and bookmarkable nested routes verified.

---

## Phase 3: User Story 2 - Dynamic Privileges Matrix & Role Management (Priority: P1)

**Goal**: Interactive matrix UI for viewing and modifying role capabilities with real-time persistence and cache invalidation.

- [X] T014 [US2] Create Server Actions for reading and updating role policies in `src/modules/auth/application/role-policies.action.ts`
- [X] T015 [US2] Create Client Component `src/components/admin/settings/PrivilegesMatrixTable.tsx` with categorized domain accordions and toggle switches
- [X] T016 [US2] Create declarative client-side wrapper `src/components/auth/PermissionGate.tsx`
- [X] T017 [US2] Integrate `PrivilegesMatrixTable` into `src/app/admin/settings/privileges/page.tsx` with data fetching and save handlers

**Checkpoint**: User Story 2 dynamic matrix editing verified end-to-end.

---

## Phase 4: User Story 3 - Administrator Role Impersonation ("View As") (Priority: P2)

**Goal**: Secure role impersonation with separate HttpOnly cookie, Redis session, sticky banner, and elevation blockers.

- [X] T018 [US3] Create impersonation service with start/stop/guard functions in `src/modules/auth/application/impersonation.service.ts`
- [X] T019 [US3] Create impersonation Server Actions and API route in `src/actions/impersonation.ts`
- [X] T020 [US3] Create sticky viewport warning banner `src/components/admin/ImpersonationBanner.tsx`
- [X] T021 [US3] Inject `ImpersonationBanner` into `src/app/admin/layout.tsx`
- [X] T022 [US3] Write unit tests for impersonation lifecycle and mutation blocking in `test/modules/auth/impersonation.test.ts`

**Checkpoint**: User Story 3 impersonation engine and safeguards verified.

---

## Phase 5: User Story 4 - Staff Role Assignments & Audit Log (Priority: P2)

**Goal**: Staff member role assignment UI, user-level capability overrides, and security audit trail.

- [X] T023 [US4] Create staff assignment actions & audit logger in `src/modules/auth/application/staff-roles.action.ts`
- [X] T024 [US4] Create staff management table & override modal in `src/components/admin/settings/StaffRoleManager.tsx`
- [X] T025 [US4] Integrate staff manager and quick impersonation triggers into `src/app/admin/settings/staff/page.tsx`
- [X] T026 [US4] Create security audit log viewer in `src/app/admin/settings/audit/page.tsx`

**Checkpoint**: User Story 4 staff role administration and audit logs verified.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Quality control, cross-cutting checks, and end-to-end verification.

- [X] T027 Run quickstart verification scenarios
- [X] T028 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
