# Implementation Plan: RBAC Super Admin Enforcement & Policy Catalog Reconciliation

**Branch**: `080-rbac-superadmin-policy-reconciliation` | **Date**: 2026-11-18 | **Spec**: [`spec.md`](./spec.md)

**Input**: Feature specification from `/specs/080-rbac-superadmin-policy-reconciliation/spec.md` (Option A — Super Admin enforcement, safe catalog reconciliation, deterministic Note lookup, and full Super Admin UI/action lock).

---

## Summary

Fix the production `clinical:inbody:read` access-denied failure for Super Admin (`admin`) and all clinical staff roles by:
1. **P0 — Server-Side Super Admin Wildcard Enforcement**: Guarantee `resolveEffectivePermissions()` returns all `PERMISSION_KEYS` whenever `baseRole === SUPER_ADMIN_ROLE_ID && !isImpersonating`, matching Spec 023 and client-side `PermissionGate.tsx` while keeping impersonation strictly bounded.
2. **P1 — Safe Catalog Reconciliation**: Add optional `knownPermissions` tracking to `RolePolicy` and extract a pure, idempotent `reconcileRolePolicies()` domain service that merges newly introduced catalog keys from `DEFAULT_ROLE_PERMISSIONS` into stale Redis/ERPNext policies without undoing intentional revocations, self-healing Redis and ERPNext on read.
3. **P1 — Deterministic ERPNext Note Persistence & Bootstrap Lock**: Query ERPNext `Note` with `order_by=modified desc&limit_page_length=1` across all reads and writes (eliminating ambiguity across existing duplicate Notes) and guard `bootstrapRolePoliciesInERPNext()` with an atomic Redis NX lock.
4. **P2 — Full Super Admin Matrix Lock & Centralized Copy**: Lock all permissions for `admin` in `updateRolePolicyAction()` and `PrivilegesMatrixTable.tsx`, stamp `knownPermissions` on save, and centralize all constants (`src/config/permissions.ts`) and localized messages (`src/copy/settings.ts`).

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16.4.6 (App Router), React 19.3.0  
**Primary Dependencies**: Auth.js v5 (`next-auth`), Zod v4, `ioredis` v6, Tailwind CSS v4, Lucide React  
**Storage**: Redis (`auth:role_policies`, `auth:staff_overrides`, `auth:permissions:version`, `auth:role_policies:bootstrap_lock`) + ERPNext v15 `Note` (`nutrishift_role_policies`, `nutrishift_staff_overrides`)  
**Testing**: Vitest 5 (`pnpm test`) with co-located `__tests__/` unit suites  
**Target Platform**: Node.js server (Next.js Server Components & Server Actions) + browser client (`PrivilegesMatrixTable`, `PermissionGate`)  
**Project Type**: Full-stack Next.js App Router web application  
**Performance Goals**: Sub-millisecond Redis hot path when `reconcileRolePolicies()` returns `changed: false`; zero extra ERPNext calls on steady-state reads; O(1) memory return for non-impersonating `admin`  
**Constraints**: Non-destructive ERPNext integration (no DocType mutations); preserve intentional revocations on non-admin roles; functions ≤ 20 lines, max nesting depth 3; zero `any`  
**Scale/Scope**: 6 predefined system roles, 33 current `PERMISSION_KEYS` (extensible), 7 source files + 4 unit test files

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle | Pre-Design Status | Post-Design Status | Evidence / Design Alignment |
|---|---|---|---|
| **I. Fail Loud** | PASS | PASS | `updateRolePolicyAction` rejects Super Admin mutation loudly; ERPNext sync failures log full structured context (`[Role Policy Repo]`, note name, error details); no silent swallowing |
| **II. No Hardcoded Values** | PASS | PASS | `SUPER_ADMIN_ROLE_ID` and `RBAC_STORAGE_CONFIG` live in `src/config/permissions.ts`; all Arabic lock labels and error messages live in `src/copy/settings.ts` |
| **III. Plan Before Act** | PASS | PASS | Spec, research, data model, contracts, quickstart, and this plan completed prior to code edits |
| **IV. Non-Destructive External Integration** | PASS | PASS | Continues using ERPNext `Note` non-destructively; optional `knownPermissions` field is stored in Note JSON without mutating vendor DocTypes |
| **V. SOLID & View-Component Separation** | PASS | PASS | Pure catalog reconciliation extracted to dedicated domain file `domain/policy-reconciliation.ts` (SRP); repo handles storage/caching; permission engine handles session evaluation; `PrivilegesMatrixTable` remains presentational |
| **VI. Strict Type Safety & Boundary Validation** | PASS | PASS | Zod `RolePolicySchema` validates optional `knownPermissions` against `PermissionKeySchema` at Redis & ERPNext boundaries; zero `any` |
| **VII. Test-Driven Verification & Quality Gate** | PASS | PASS | Dedicated Vitest suites planned for domain reconciler, permission engine, repository, and server action; full `pnpm lint && pnpm type-check && pnpm test && pnpm build` gate required |
| **MariaDB & Concurrency Invariants** | PASS | PASS | Timestamp format stays `YYYY-MM-DD HH:mm:ss`; `bootstrapRolePoliciesInERPNext()` acquires an atomic Redis `SET ... NX EX` lock |

**Gate Verdict**: **PASS** — Zero violations; no complexity exceptions needed.

---

## Project Structure

### Documentation (this feature)

```text
specs/080-rbac-superadmin-policy-reconciliation/
├── spec.md                                   # Feature specification (Option A refined)
├── plan.md                                   # This file (/speckit-plan output)
├── research.md                               # Phase 0 live evidence & architectural decisions
├── data-model.md                             # Phase 1 entity schemas & state transitions
├── quickstart.md                             # Phase 1 runnable validation & test scenarios
├── contracts/
│   └── rbac-reconciliation.contract.ts       # Phase 1 TypeScript domain/action contracts
└── tasks.md                                  # Phase 2 output (/speckit-tasks - not yet created)
```

### Source Code (repository root)

```text
src/
├── config/
│   └── permissions.ts                                         # Add SUPER_ADMIN_ROLE_ID & RBAC_STORAGE_CONFIG
├── copy/
│   └── settings.ts                                            # Add centralized privileges lock/error copy
├── components/
│   ├── auth/
│   │   └── PermissionGate.tsx                                 # Use SUPER_ADMIN_ROLE_ID constant
│   └── admin/
│       └── settings/
│           └── PrivilegesMatrixTable.tsx                      # Lock all permissions for SUPER_ADMIN_ROLE_ID + use copy
└── modules/
    └── auth/
        ├── domain/
        │   ├── permissions.types.ts                           # Add optional knownPermissions to RolePolicySchema
        │   ├── policy-reconciliation.ts                       # [NEW] Pure idempotent reconcileRolePolicies()
        │   └── __tests__/
        │       └── policy-reconciliation.test.ts              # [NEW] Unit tests for catalog evolution & revocation safety
        ├── application/
        │   ├── permission-engine.ts                           # P0 Super Admin universal access (when !isImpersonating)
        │   ├── role-policies.action.ts                        # Lock all admin perms & stamp knownPermissions on save
        │   └── __tests__/
        │       ├── permission-engine.test.ts                  # [NEW] Unit tests for Super Admin & impersonation guards
        │       └── role-policies.action.test.ts               # [NEW] Unit tests for admin lock & knownPermissions save
        └── infrastructure/
            ├── role-policy.repo.ts                            # Reconcile on read, order_by=modified desc, Redis NX bootstrap lock
            └── __tests__/
                └── role-policy.repo.test.ts                   # [NEW] Unit tests for self-healing cache, ordering, NX lock
```

**Structure Decision**: Extends the existing DDD module layout under `src/modules/auth/{domain,application,infrastructure}` with co-located `__tests__/` directories, keeping pure reconciliation logic isolated from Redis/ERPNext I/O for fast deterministic unit testing.

---

## Implementation Phases

### Phase 1 — Constants, Copy & Domain Schema (Foundation)
- Export `SUPER_ADMIN_ROLE_ID = 'admin' as const` and `RBAC_STORAGE_CONFIG` in `src/config/permissions.ts`.
- Add `SETTINGS_COPY.privileges` messages (Super Admin locked badge, Super Admin immutable feedback, server action rejection message) in `src/copy/settings.ts`.
- Add `knownPermissions: z.array(PermissionKeySchema).optional()` to `RolePolicySchema` in `src/modules/auth/domain/permissions.types.ts`.

### Phase 2 — Pure Policy Catalog Reconciliation (`P1`)
- Create `src/modules/auth/domain/policy-reconciliation.ts` implementing `reconcileRolePolicies()` with small, focused helper functions (≤ 20 lines each, nesting ≤ 3):
  - `buildLegacyPermissionUniverse(registry)`
  - `reconcileSinglePolicy(policy, legacyUniverse, catalogKeys, defaultRolePermissions)`
  - `reconcileRolePolicies(registry, catalogKeys?, defaultRolePermissions?)`
- Create co-located unit tests in `src/modules/auth/domain/__tests__/policy-reconciliation.test.ts`.

### Phase 3 — Server-Side Super Admin Enforcement (`P0`)
- Update `resolveEffectivePermissions()` in `src/modules/auth/application/permission-engine.ts`:
  - Short-circuit when `baseRole === SUPER_ADMIN_ROLE_ID && !isImpersonating` to return `{ userId, roleId: baseRole, permissions: [...PERMISSION_KEYS], isImpersonating: false }`.
  - Keep non-admin and impersonation flows intact (always stripping `RESTRICTED_IMPERSONATION_PERMISSIONS` when `isImpersonating === true`).
- Update `PermissionGate.tsx` to import `SUPER_ADMIN_ROLE_ID` from `@/config/permissions`.
- Create `src/modules/auth/application/__tests__/permission-engine.test.ts`.

### Phase 4 — Repository Self-Healing, Deterministic Ordering & NX Lock (`P1`)
- Update `src/modules/auth/infrastructure/role-policy.repo.ts`:
  - Stamp `knownPermissions: [...PERMISSION_KEYS]` in `generateInitialRolePolicies()`.
  - Build ERPNext `Note` query URLs via `URLSearchParams` with `order_by: 'modified desc'` and `limit_page_length: '1'` for `getRolePolicies`, `saveRolePolicies`, `getStaffOverrides`, and `saveStaffOverrides`.
  - Run `reconcileRolePolicies()` on both Redis cache hits and ERPNext Note reads:
    - When `changed === true` on Redis hit: refresh Redis immediately and persist reconciled registry to ERPNext Note via a guarded helper (structured error log on failure).
    - When `changed === true` on ERPNext hit: persist reconciled registry to the fetched `notes[0].name` and refresh Redis.
  - Guard `bootstrapRolePoliciesInERPNext()` with `redis.set(RBAC_STORAGE_CONFIG.redisBootstrapLockKey, '1', 'EX', RBAC_STORAGE_CONFIG.bootstrapLockTtlSeconds, 'NX')`.
- Create `src/modules/auth/infrastructure/__tests__/role-policy.repo.test.ts`.

### Phase 5 — Full Super Admin Lock in Action & UI (`P2`)
- Update `src/modules/auth/application/role-policies.action.ts`:
  - Reject any mutation targeting `SUPER_ADMIN_ROLE_ID` (all Super Admin permissions are immutable per Spec 023) with copy from `SETTINGS_COPY.privileges`.
  - Stamp `knownPermissions: [...PERMISSION_KEYS]` when persisting non-admin role updates.
- Update `src/components/admin/settings/PrivilegesMatrixTable.tsx`:
  - Lock all switches when `activeRole.roleId === SUPER_ADMIN_ROLE_ID` (not only `permKey.startsWith('admin:')`).
  - Disable Save/Reset controls when viewing the immutable `admin` role and display localized copy from `SETTINGS_COPY.privileges`.
- Create `src/modules/auth/application/__tests__/role-policies.action.test.ts`.

### Phase 6 — Verification & Live Smoke Check
- Execute `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- Verify `/admin/patients/[id]/inbody`, `/admin/services/reports`, and `/admin/settings/privileges` behave as documented in `quickstart.md`.

---

## Complexity Tracking

No Constitution violations were introduced; no complexity justifications required.
