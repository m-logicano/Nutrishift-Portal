# Phase 0 Research: RBAC Super Admin Enforcement & Policy Catalog Reconciliation

**Feature**: `080-rbac-superadmin-policy-reconciliation`  
**Date**: 2026-11-18  
**Spec**: [`spec.md`](./spec.md)

---

## 1. Live Production / Dev Evidence Summary

Direct read-only inspection of ERPNext and Redis on 2026-11-18 confirmed:

- **ERPNext User (`mahmoud.mostafa20132013@gmail.com`)**:
  - Roles: `['Patient', 'Customer', 'Desk User', 'System Manager', 'Healthcare Administrator', 'Physician']`
  - Mapped via `checkERPNextStaffRole()` → `staffRole = 'admin'`.
- **ERPNext `Note` (`title = "nutrishift_role_policies"`)**:
  - **3 duplicate Notes** exist (`c68983i280`, `c6c6uv8o4v` from `2026-11-06 05:09:20/21`, and `q6tdg0ap37` from `2026-11-07 19:47:02`).
  - Stored permission counts in the oldest Note returned as `notes[0]`:
    - `admin`: 27 (`has_inbody = false`)
    - `clinic_manager`: 24 (`has_inbody = false`)
    - `dietitian`: 6 (`has_inbody = false`)
    - `receptionist`: 12 (`has_inbody = false`)
    - `nurse`: 5 (`has_inbody = false`)
    - `accountant`: 9 (`has_inbody = false`)
- **Redis (`auth:role_policies`)**:
  - Cached the exact same stale 27-permission snapshot (`admin` count = 27, `has_inbody = false`).
- **Code catalog (`src/config/permissions.ts`)**:
  - Currently defines **33** `PERMISSION_KEYS` (the original 27 from commit `739bced` + 6 added in commit `ef2576f` on 2026-11-14).

---

## 2. Architectural Decisions

### Decision 1: Keep `admin` as Immutable Super Admin (Option A)

- **Decision**: Retain `admin` (`SUPER_ADMIN_ROLE_ID = 'admin'`) as the single Super Admin role ID, enforce universal `PERMISSION_KEYS` access in `resolveEffectivePermissions()` when `isImpersonating === false`, and lock all permissions for `admin` in `updateRolePolicyAction()` and `PrivilegesMatrixTable.tsx`.
- **Rationale**:
  - Matches Spec 023 (`specs/023-roles-privileges-settings/data-model.md#L244`: *"All permissions (`*`) — cannot be revoked"*).
  - Matches client-side `src/components/auth/PermissionGate.tsx#L36-38`.
  - Preserves `clinic_manager` as the scoped business/clinic manager role.
  - Zero breaking changes to Auth.js JWT claims, `StaffRole`, or ERPNext role mappings.
- **Alternatives considered**:
  - *Option B (introduce new `super_admin` role separate from `admin`)*: Rejected — contradicts Spec 023, duplicates `clinic_manager`, and forces breaking changes across JWT, session types, ERPNext login/Google sync, and route guards.

---

### Decision 2: Track Catalog Evolution via Optional `knownPermissions` on `RolePolicy`

- **Decision**: Add `knownPermissions: z.array(PermissionKeySchema).optional()` to `RolePolicySchema` and implement a pure `reconcileRolePolicies(registry)` function in `src/modules/auth/domain/policy-reconciliation.ts`.
- **How reconciliation works**:
  1. Compute the legacy fallback universe once: `persistedUniverse = new Set(Object.values(registry).flatMap(p => p.permissions))`.
  2. For each existing role `policy`:
     - If `policy.roleId === SUPER_ADMIN_ROLE_ID`: enforce `permissions = [...PERMISSION_KEYS]` and `knownPermissions = [...PERMISSION_KEYS]`.
     - Otherwise:
       - `knownSet = policy.knownPermissions ? new Set(policy.knownPermissions) : persistedUniverse`.
       - `newKeys = PERMISSION_KEYS.filter(key => !knownSet.has(key))`.
       - `roleDefaults = new Set(DEFAULT_ROLE_PERMISSIONS[policy.roleId] ?? [])`.
       - Append every `key` in `newKeys` where `roleDefaults.has(key)` and `!policy.permissions.includes(key)`.
       - Set `knownPermissions = [...PERMISSION_KEYS]`.
  3. For any system role in `DEFAULT_ROLE_PERMISSIONS` missing from `registry`: seed it from `generateInitialRolePolicies()[roleId]` (with `knownPermissions: [...PERMISSION_KEYS]`).
  4. Mark `changed = true` whenever any role's `permissions` set, `knownPermissions` set, or role membership changed.
- **Rationale**:
  - **Zero envelope breakage**: `RolePoliciesRegistry` remains `Record<string, RolePolicy>`, so `Object.values(registry)` in `PrivilegesMatrixTable.tsx` and all callers continue working unchanged.
  - **Preserves deliberate revocations**: Once `knownPermissions` contains a key `k`, revoking `k` from any or even all non-admin roles will never cause `k` to be re-added on future reads.
  - **Handles existing legacy snapshots cleanly**: On the live Nov-6 snapshot (which lacks `knownPermissions`), `persistedUniverse` equals the exact 27 pre-existing keys (because `admin` held all 27), so only the 6 genuinely new Nov-14 keys are treated as new.
  - **Fast path after first heal**: Once reconciled and written to Redis/ERPNext with `knownPermissions = [...PERMISSION_KEYS]`, subsequent calls see `changed === false` with zero writes.
- **Alternatives considered**:
  - *Blindly unioning `DEFAULT_ROLE_PERMISSIONS` on every read*: Rejected — would silently undo every manual revocation made in `/admin/settings/privileges`.
  - *Top-level `_meta` key inside `RolePoliciesRegistry`*: Rejected — breaks `z.record(z.string(), RolePolicySchema)` and `Object.values(registry)` iteration in `PrivilegesMatrixTable`.
  - *Integer `catalogVersion` alone*: Rejected — fragile because developers adding a key to `PERMISSION_KEYS` could forget to bump a separate manual version number; comparing against `PERMISSION_KEYS` itself is self-maintaining (single source of truth).

---

### Decision 3: Deterministic ERPNext Note Query + Atomic Redis NX Bootstrap Lock

- **Decision**:
  - Build ERPNext `Note` query URLs with `URLSearchParams` specifying `order_by: 'modified desc'` and `limit_page_length: '1'` for both reads (`getRolePolicies`, `getStaffOverrides`) and upsert lookups (`saveRolePolicies`, `saveStaffOverrides`).
  - Guard `bootstrapRolePoliciesInERPNext()` with an atomic Redis NX lock (`redis.set(LOCK_KEY, '1', 'EX', 15, 'NX')`) so concurrent cold-start requests cannot create duplicate ERPNext `Note` documents.
  - When `getRolePolicies()` reconciles a stale snapshot, immediately write the reconciled registry back to Redis (`auth:role_policies`). If the stale snapshot came from ERPNext (or Redis lacked `knownPermissions`), persist the reconciled snapshot back to the latest ERPNext `Note` via a dedicated non-blocking helper that logs structured error context on failure (without masking or silently swallowing).
- **Rationale**:
  - Eliminates non-deterministic selection among the 3 existing duplicate `Note` rows (`c68983i280`, `c6c6uv8o4v`, `q6tdg0ap37`).
  - Directly fulfills Constitution's Concurrency & Distributed Locking mandate (*"acquire atomic Redis NX locks with bounded TTLs"*).
- **Alternatives considered**:
  - *Deleting duplicate ERPNext Notes automatically during runtime reads*: Rejected — destructive side effects inside a read path violate least surprise and Constitution Principle IV; cleanup of legacy duplicate Notes can be done explicitly/manually if desired while `order_by=modified desc&limit_page_length=1` immediately makes reads and writes deterministic.

---

### Decision 4: Centralized Constants & Copy

- **Decision**:
  - Add `SUPER_ADMIN_ROLE_ID = 'admin' as const` and `RBAC_STORAGE_CONFIG` (Redis keys, TTLs, bootstrap lock TTL, ERPNext Note titles) in `src/config/permissions.ts`.
  - Add centralized Arabic copy for Super Admin lock badges, feedback alerts, and error messages in `src/copy/settings.ts` under `SETTINGS_COPY.privileges`.
- **Rationale**: Enforces Constitution Principle II (No Hardcoded Values) across `permission-engine.ts`, `role-policy.repo.ts`, `role-policies.action.ts`, `PermissionGate.tsx`, and `PrivilegesMatrixTable.tsx`.
