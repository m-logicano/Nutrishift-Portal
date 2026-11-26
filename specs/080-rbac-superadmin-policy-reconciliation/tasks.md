# Tasks: RBAC Super Admin Enforcement & Policy Catalog Reconciliation

**Input**: Design documents from `/specs/080-rbac-superadmin-policy-reconciliation/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/rbac-reconciliation.contract.ts`, `quickstart.md`

**Organization**: Tasks are grouped by foundational layer and user story (US1–US4) with test-first execution.

---

## Phase 1: Foundational Constants, Copy & Domain Schema

**Purpose**: Centralize RBAC constants, Arabic lock copy, and optional `knownPermissions` schema before story work begins.

- [X] T001 [P] Export `SUPER_ADMIN_ROLE_ID` and `RBAC_STORAGE_CONFIG` in `src/config/permissions.ts`
- [X] T002 [P] Add centralized Super Admin lock & error copy (`SETTINGS_COPY.privileges`) in `src/copy/settings.ts`
- [X] T003 [P] Add optional `knownPermissions` array validated against `PermissionKeySchema` to `RolePolicySchema` in `src/modules/auth/domain/permissions.types.ts`

---

## Phase 2: User Story 1 — Server-Side Super Admin Universal Access (Priority: P0) 🎯 MVP

**Goal**: Ensure `resolveEffectivePermissions()` always returns all `PERMISSION_KEYS` for `SUPER_ADMIN_ROLE_ID` when `isImpersonating === false`, while strictly preserving impersonation restrictions.

### Tests for User Story 1

- [X] T004 [US1] Write failing unit tests for Super Admin bypass, override immunity, and impersonation stripping in `src/modules/auth/application/__tests__/permission-engine.test.ts`

### Implementation for User Story 1

- [X] T005 [US1] Enforce `SUPER_ADMIN_ROLE_ID` universal access when `!isImpersonating` in `src/modules/auth/application/permission-engine.ts`
- [X] T006 [P] [US1] Reuse `SUPER_ADMIN_ROLE_ID` in `src/components/auth/PermissionGate.tsx`

---

## Phase 3: User Story 2 — Safe Catalog Evolution & Policy Reconciliation (Priority: P1)

**Goal**: Reconcile newly introduced catalog permissions into persisted role policies without undoing intentional revocations.

### Tests for User Story 2

- [X] T007 [US2] Write failing unit tests for legacy snapshot reconciliation, revocation preservation, new role seeding, and idempotency in `src/modules/auth/domain/__tests__/policy-reconciliation.test.ts`

### Implementation for User Story 2

- [X] T008 [US2] Implement pure `reconcileRolePolicies()` with small focused helpers in `src/modules/auth/domain/policy-reconciliation.ts`

---

## Phase 4: User Story 3 — Deterministic Latest ERPNext Note Lookup & Safe Bootstrap Locking (Priority: P1)

**Goal**: Integrate `reconcileRolePolicies()` into `role-policy.repo.ts`, query ERPNext `Note` deterministically with `order_by=modified desc&limit_page_length=1`, and protect cold bootstrap with a Redis NX lock.

### Tests for User Story 3

- [X] T009 [US3] Write failing unit tests for cache/ERPNext reconciliation self-healing, `order_by=modified desc&limit_page_length=1` query params, and Redis NX bootstrap lock in `src/modules/auth/infrastructure/__tests__/role-policy.repo.test.ts`

### Implementation for User Story 3

- [X] T010 [US3] Update `src/modules/auth/infrastructure/role-policy.repo.ts` to stamp `knownPermissions` in `generateInitialRolePolicies()`, reconcile on Redis & ERPNext reads, self-heal stale Redis/ERPNext entries, query Notes deterministically via `URLSearchParams`, and acquire Redis NX lock on bootstrap

---

## Phase 5: User Story 4 — Full Super Admin Protection in Privileges Matrix UI & Server Actions (Priority: P2)

**Goal**: Lock all permissions (not just `admin:*`) for `SUPER_ADMIN_ROLE_ID` in both `updateRolePolicyAction()` and `PrivilegesMatrixTable.tsx`, and stamp `knownPermissions` on non-admin saves.

### Tests for User Story 4

- [X] T011 [US4] Write failing unit tests for Super Admin full-role mutation rejection and `knownPermissions` stamping on non-admin save in `src/modules/auth/application/__tests__/role-policies.action.test.ts`

### Implementation for User Story 4

- [X] T012 [US4] Update `updateRolePolicyAction()` in `src/modules/auth/application/role-policies.action.ts` to reject any `SUPER_ADMIN_ROLE_ID` modification using `SETTINGS_COPY.privileges` and stamp `knownPermissions` on non-admin saves
- [X] T013 [P] [US4] Update `src/components/admin/settings/PrivilegesMatrixTable.tsx` to lock all switches and disable Save/Reset for `SUPER_ADMIN_ROLE_ID` using centralized `SETTINGS_COPY.privileges` copy

---

## Phase 6: Verification Gate & Polish

**Purpose**: Run full automated verification gate and verify live cache/ERPNext readiness.

- [X] T014 Run full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [X] T015 Mark all completed tasks `[X]` in `specs/080-rbac-superadmin-policy-reconciliation/tasks.md` and report final completion summary
