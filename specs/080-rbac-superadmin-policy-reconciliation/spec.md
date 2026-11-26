# Feature Specification: RBAC Super Admin Enforcement & Policy Catalog Reconciliation

**Feature Branch**: `080-rbac-superadmin-policy-reconciliation`  
**Created**: 2026-11-18  
**Status**: Planned  
**Input**: Option A — Enforce Super Admin (`admin`) wildcard access on the server, reconcile newly introduced catalog permissions into persisted ERPNext/Redis role policies without clobbering intentional revocations, deterministically read/write the latest ERPNext policy Note, and lock all `admin` permissions in the Privileges Matrix UI and Server Actions.

---

## 1. Problem Statement & Business Context

When a Super Admin user (`role = 'admin'`, mapped from ERPNext `System Manager` / `Healthcare Administrator`) navigated to a patient's InBody page (`/admin/patients/[id]/inbody`), server-side authorization threw:

```text
[Permission Guard] Access denied. User: mahmoud.mostafa20132013@gmail.com, Role: admin, Required: clinical:inbody:read
```

Root-cause investigation against live ERPNext and Redis confirmed three defects:

1. **Server-side Super Admin mismatch**: Spec 023 defines `admin` (`مدير النظام (Super Admin)`) as holding all permissions (`*`) that cannot be revoked, and client-side `PermissionGate.tsx` grants `admin` universal access. However, server-side `resolveEffectivePermissions()` reads `policies['admin'].permissions` verbatim from persisted storage without enforcing Super Admin wildcard access.
2. **Stale persisted policy snapshots**: `nutrishift_role_policies` (ERPNext `Note`) and `auth:role_policies` (Redis) were bootstrapped on 2026-11-06 with 27 permissions. When 6 new clinical permissions (`clinical:service_reports:{create,extract,verify,amend,sync}` and `clinical:inbody:read`) were added to `src/config/permissions.ts` on 2026-11-14 (Feature 054/055), `getRolePolicies()` validated the old 27-key snapshot and never reconciled the newly introduced catalog permissions into any persisted role (`admin`, `clinic_manager`, `dietitian`, `receptionist`, `nurse`).
3. **Non-deterministic duplicate ERPNext Notes & partial admin UI lock**: Concurrent cold bootstraps created 3 duplicate `Note` records titled `nutrishift_role_policies` in ERPNext, and `getRolePolicies()` queries without `order_by=modified desc`. Additionally, `PrivilegesMatrixTable.tsx` and `updateRolePolicyAction()` only lock `admin:*`-prefixed permissions for the `admin` role rather than locking the entire Super Admin role.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 — Server-Side Super Admin Universal Access (Priority: P0)

As a clinic Super Admin (`admin`), I always have access to every registered capability in `PERMISSION_KEYS` on the server (including newly deployed clinical permissions such as `clinical:inbody:read`), except when actively impersonating another role.

**Why this priority**: Immediately resolves production lockouts whenever new permissions are introduced and brings the server permission engine into parity with Spec 023 and `PermissionGate.tsx`.

**Independent Test**: Invoke `resolveEffectivePermissions(userId, 'admin', false)` with a stale persisted policy missing `clinical:inbody:read` and verify all `PERMISSION_KEYS` are returned; invoke with `isImpersonating = true` (or an assumed role) and verify `RESTRICTED_IMPERSONATION_PERMISSIONS` remain stripped.

**Acceptance Scenarios**:

1. **Given** an authenticated Super Admin (`effectiveRole === 'admin'`) who is NOT impersonating, **When** `resolveEffectivePermissions` runs even against a stale persisted policy or user revoke override, **Then** the resolved context contains every key in `PERMISSION_KEYS`.
2. **Given** an authenticated Super Admin actively impersonating `receptionist` (`isImpersonating === true`), **When** `resolveEffectivePermissions` runs, **Then** only the `receptionist` role's permissions minus `RESTRICTED_IMPERSONATION_PERMISSIONS` are returned.
3. **Given** an impersonation session somehow assuming `'admin'` (`isImpersonating === true`), **When** `resolveEffectivePermissions` runs, **Then** the non-impersonating Super Admin bypass does NOT activate and `RESTRICTED_IMPERSONATION_PERMISSIONS` are stripped.

---

### User Story 2 — Safe Catalog Evolution & Policy Reconciliation (Priority: P1)

As a clinic staff member (`clinic_manager`, `dietitian`, `receptionist`, `nurse`, `accountant`), when new permissions are added to `src/config/permissions.ts` in a code deployment, my persisted role policy automatically receives newly introduced permissions included in `DEFAULT_ROLE_PERMISSIONS` for my role—without re-granting older permissions that an administrator intentionally revoked.

**Why this priority**: Unblocks all clinical roles (`dietitian`, `nurse`, `receptionist`, `clinic_manager`) for InBody and Service Report routes immediately after deployment and prevents this failure class from recurring on every future feature.

**Independent Test**: Load a persisted registry representing the 2026-11-06 27-permission snapshot (with one intentional revocation, e.g., `financial:refunds:execute` removed from `clinic_manager`) through `reconcileRolePolicies()`; verify `clinical:inbody:read` and `clinical:service_reports:*` are added per `DEFAULT_ROLE_PERMISSIONS`, while `financial:refunds:execute` remains revoked.

**Acceptance Scenarios**:

1. **Given** a legacy persisted policy registry without `knownPermissions`, **When** `getRolePolicies()` loads it from Redis or ERPNext, **Then** keys absent from the legacy persisted permission universe are treated as newly introduced, merged into each role according to `DEFAULT_ROLE_PERMISSIONS`, and `knownPermissions` is stamped with the current `PERMISSION_KEYS`.
2. **Given** a reconciled policy registry whose `knownPermissions` already includes `clinical:inbody:read` while `receptionist.permissions` intentionally excludes it, **When** `getRolePolicies()` loads it, **Then** `clinical:inbody:read` is NOT re-granted to `receptionist`.
3. **Given** a future deployment that adds a brand-new key `X` to `PERMISSION_KEYS` and `DEFAULT_ROLE_PERMISSIONS.dietitian`, **When** `getRolePolicies()` loads a previously reconciled policy whose `knownPermissions` lacks `X`, **Then** `X` is automatically added to `dietitian.permissions` and `knownPermissions` is updated.
4. **Given** reconciliation detects changes against Redis or ERPNext, **When** `getRolePolicies()` completes, **Then** the reconciled registry is written back to Redis immediately and healed in ERPNext so subsequent reads hit the fast path.

---

### User Story 3 — Deterministic Latest ERPNext Note Lookup & Safe Bootstrap Locking (Priority: P1)

As the system operator, I want policy reads and writes to always target the most recently modified ERPNext `Note` (`order_by=modified desc&limit_page_length=1`) and guard cold auto-bootstrapping with an atomic Redis NX lock so duplicate `Note` documents are neither created nor read inconsistently.

**Why this priority**: Live ERPNext already has 3 duplicate `nutrishift_role_policies` notes (`c68983i280`, `c6c6uv8o4v`, `q6tdg0ap37`), making unordered `notes[0]` lookups non-deterministic.

**Independent Test**: Mock `erpnext.get` and verify the query string requests `order_by` descending by `modified` with `limit_page_length=1`; verify concurrent `bootstrapRolePoliciesInERPNext()` calls acquire a Redis NX lock before creating a Note.

**Acceptance Scenarios**:

1. **Given** multiple ERPNext `Note` records sharing `title = "nutrishift_role_policies"`, **When** `getRolePolicies()` or `saveRolePolicies()` queries ERPNext, **Then** it explicitly orders by `modified desc` with `limit_page_length=1` so reads and updates target the exact same latest document.
2. **Given** cold Redis and no ERPNext `Note`, **When** two requests concurrently trigger bootstrap, **Then** only the caller acquiring the atomic Redis NX lock issues `POST /api/resource/Note`.

---

### User Story 4 — Full Super Admin Protection in Privileges Matrix UI & Server Actions (Priority: P2)

As a clinic administrator viewing `/admin/settings/privileges`, the `admin` (Super Admin) role displays all permissions enabled and locked, and both UI and server action prevent revoking *any* permission (not just `admin:*`) from `admin`.

**Why this priority**: Keeps UI, server action validation, and Spec 023 aligned so no administrator can believe they revoked a clinical or financial permission from `admin`.

**Independent Test**: Call `updateRolePolicyAction({ roleId: 'admin', permissions: subsetMissingInBody })` and verify it returns `{ success: false, error: ... }` using centralized copy from `src/copy/settings.ts`.

**Acceptance Scenarios**:

1. **Given** an admin selects `admin` in `PrivilegesMatrixTable`, **When** the permission domains render, **Then** every permission switch across Clinical, Financial, Catalog, and Admin domains is checked and locked (`disabled`), and toggling is blocked with a localized notice from `src/copy/settings.ts`.
2. **Given** a direct invocation of `updateRolePolicyAction` targeting `admin` with any missing `PERMISSION_KEYS` entry, **When** validated on the server, **Then** the action rejects the mutation without persisting changes.
3. **Given** a valid save for a non-admin role (e.g. `receptionist`), **When** `updateRolePolicyAction` persists the update, **Then** `knownPermissions` is set to `[...PERMISSION_KEYS]` so the explicit revocations are permanently respected.

---

## 3. Functional Requirements

- **FR-001**: Export `SUPER_ADMIN_ROLE_ID = 'admin' as const` in `src/config/permissions.ts` and replace inline `'admin'` policy/guard literals in the affected auth files.
- **FR-002**: `resolveEffectivePermissions()` MUST return all `PERMISSION_KEYS` when `baseRole === SUPER_ADMIN_ROLE_ID && !isImpersonating`, immune to stale policies or `customRevoked` overrides.
- **FR-003**: `resolveEffectivePermissions()` MUST continue enforcing `RESTRICTED_IMPERSONATION_PERMISSIONS` whenever `isImpersonating === true`.
- **FR-004**: `RolePolicySchema` in `src/modules/auth/domain/permissions.types.ts` MUST add optional `knownPermissions: z.array(PermissionKeySchema).optional()`.
- **FR-005**: Introduce a pure, unit-testable `reconcileRolePolicies(registry: RolePoliciesRegistry)` function that:
  - Always normalizes `SUPER_ADMIN_ROLE_ID` permissions to `[...PERMISSION_KEYS]`.
  - Adds any newly introduced system role present in `DEFAULT_ROLE_PERMISSIONS` but missing from `registry`.
  - Computes newly introduced keys per role from `knownPermissions` (or from the legacy persisted key universe when `knownPermissions` is absent), merges matching `DEFAULT_ROLE_PERMISSIONS[roleId]` keys without re-granting intentionally revoked keys, and stamps `knownPermissions: [...PERMISSION_KEYS]`.
  - Returns `{ registry, changed }`.
- **FR-006**: `getRolePolicies()` MUST reconcile both Redis-cached and ERPNext-fetched registries, update Redis immediately when `changed === true`, and persist reconciled policies back to ERPNext when the ERPNext snapshot itself was stale (logging with full context on write failure without swallowing silently).
- **FR-007**: ERPNext `Note` queries in `role-policy.repo.ts` MUST use `URLSearchParams` with `order_by=modified desc` and `limit_page_length=1`, and `bootstrapRolePoliciesInERPNext()` MUST acquire an atomic Redis NX lock with bounded TTL.
- **FR-008**: `updateRolePolicyAction()` and `PrivilegesMatrixTable.tsx` MUST lock all `PERMISSION_KEYS` for `SUPER_ADMIN_ROLE_ID` (not only `admin:*`), source all user-facing messages from `src/copy/settings.ts`, and stamp `knownPermissions: [...PERMISSION_KEYS]` on saved policies.

---

## 4. Non-Goals & Constraints

- **No role taxonomy change**: Option B (`super_admin` vs `admin` split) is explicitly rejected; `admin` remains Super Admin and `clinic_manager` remains clinic/business manager.
- **No destructive ERPNext schema changes**: Continue storing policies non-destructively in ERPNext `Note` (`nutrishift_role_policies`).
- **No backward-compatibility shims for dead code**: Existing `RolePoliciesRegistry` shape (`Record<string, RolePolicy>`) stays clean; `knownPermissions` is a standard optional domain field.
- **Clean code compliance**: Functions ≤ 20 lines, max nesting depth 3, strict TypeScript (no `any`), co-located Vitest unit tests, full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
