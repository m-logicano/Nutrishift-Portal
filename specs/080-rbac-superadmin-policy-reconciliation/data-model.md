# Phase 1 Data Model: RBAC Super Admin Enforcement & Policy Catalog Reconciliation

**Feature**: `080-rbac-superadmin-policy-reconciliation`  
**Date**: 2026-11-18  
**Spec**: [`spec.md`](./spec.md)

---

## 1. Entities & Schemas

### 1.1 `RolePolicy` (Extended)

Location: `src/modules/auth/domain/permissions.types.ts`

| Field | Type | Required | Description & Validation |
|---|---|---|---|
| `roleId` | `string` | Yes | Unique role identifier (`min(2).max(50)`), e.g., `'admin'`, `'clinic_manager'`, `'dietitian'`, `'receptionist'`, `'nurse'`, `'accountant'` |
| `title` | `string` | Yes | Localized role display title (`min(2).max(100)`) |
| `description` | `string` | Yes | Role scope description (`max(500)`) |
| `isSystem` | `boolean` | Yes (default `false`) | Built-in system role flag |
| `permissions` | `PermissionKey[]` | Yes | Active granted permissions validated against `PermissionKeySchema` |
| `knownPermissions` | `PermissionKey[]` | Optional | Snapshot of `PERMISSION_KEYS` already reconciled/reviewed for this role; absent on legacy pre-080 records |
| `updatedAt` | `string` | Yes | MariaDB-safe UTC/local timestamp (`YYYY-MM-DD HH:mm:ss`) |
| `updatedBy` | `string` | Yes | Actor email or `'system'` |

### 1.2 `RolePoliciesRegistry`

Location: `src/modules/auth/domain/permissions.types.ts`

- Type: `Record<string, RolePolicy>` (`z.record(z.string(), RolePolicySchema)`).
- Storage targets:
  - **Primary cache**: Redis key `auth:role_policies` (TTL: 86,400s).
  - **Persistent store**: ERPNext `Note` document with `title = "nutrishift_role_policies"` (queried with `order_by=modified desc&limit_page_length=1`).
  - **Bootstrap lock**: Redis NX key `auth:role_policies:bootstrap_lock` (TTL: 15s).

### 1.3 `PolicyReconciliationResult` (Pure Domain Output)

Location: `src/modules/auth/domain/policy-reconciliation.ts`

| Field | Type | Description |
|---|---|---|
| `registry` | `RolePoliciesRegistry` | Normalized registry where `admin` has all `PERMISSION_KEYS`, missing system roles are seeded, newly introduced permissions are merged per defaults, and every role carries `knownPermissions` |
| `changed` | `boolean` | `true` iff any role was added, had permissions updated, or had `knownPermissions` updated |
| `addedKeysByRole` | `Record<string, PermissionKey[]>` | Audit/diagnostic map of newly reconciled permission keys per role |

### 1.4 `EffectivePermissionContext` (Unchanged Public Shape)

Location: `src/modules/auth/domain/permissions.types.ts`

| Field | Type | Description |
|---|---|---|
| `userId` | `string` | User identifier |
| `roleId` | `string` | Effective role (`assumedRole` if impersonating, else staff/user role) |
| `permissions` | `PermissionKey[]` | Resolved effective permission keys |
| `isImpersonating` | `boolean` (optional) | Whether resolved inside an active impersonation session |

---

## 2. State Transitions & Resolution Invariants

### 2.1 `resolveEffectivePermissions(userId, baseRole, isImpersonating)`

```mermaid
flowchart TD
    A["resolveEffectivePermissions(userId, baseRole, isImpersonating)"] --> B{"baseRole === 'admin' AND !isImpersonating?"}
    B -- Yes --> C["Return all PERMISSION_KEYS (immutable Super Admin)"]
    B -- No --> D["Load reconciled policies + staff overrides"]
    D --> E["Seed effectiveSet from policies[baseRole].permissions"]
    E --> F["Apply userOverride: add customGranted, delete customRevoked"]
    F --> G{"isImpersonating === true?"}
    G -- Yes --> H["Delete all RESTRICTED_IMPERSONATION_PERMISSIONS"]
    G -- No --> I["Return EffectivePermissionContext"]
    H --> I
```

**Invariants**:
- Non-impersonating `admin` ALWAYS receives every key in `PERMISSION_KEYS`, regardless of Redis/ERPNext snapshot age or `staffOverrides`.
- Any impersonation session (`isImpersonating === true`) NEVER receives the Super Admin shortcut and ALWAYS strips `RESTRICTED_IMPERSONATION_PERMISSIONS`.

### 2.2 `reconcileRolePolicies(rawRegistry)`

```mermaid
flowchart TD
    A["Input: persisted RolePoliciesRegistry"] --> B["Build legacyUniverse = union of all persisted permissions"]
    B --> C["Iterate each role in persisted registry"]
    C --> D{"roleId === 'admin'?"}
    D -- Yes --> E["Set permissions = PERMISSION_KEYS, knownPermissions = PERMISSION_KEYS"]
    D -- No --> F["knownSet = policy.knownPermissions ?? legacyUniverse"]
    F --> G["newKeys = PERMISSION_KEYS minus knownSet"]
    G --> H["Merge newKeys intersecting DEFAULT_ROLE_PERMISSIONS[roleId]"]
    H --> I["Set knownPermissions = PERMISSION_KEYS"]
    E --> J["Seed any system role in DEFAULT_ROLE_PERMISSIONS missing from registry"]
    I --> J
    J --> K["Return { registry, changed, addedKeysByRole }"]
```

**Invariants**:
- **Idempotency**: Calling `reconcileRolePolicies(result.registry)` a second time MUST always return `changed === false` and an identical registry.
- **Revocation preservation**: If `k ∈ policy.knownPermissions` and `k ∉ policy.permissions` for a non-admin role, `k` MUST remain absent from `policy.permissions`.
- **Catalog evolution**: If `k ∈ PERMISSION_KEYS` and `k ∉ policy.knownPermissions` and `k ∈ DEFAULT_ROLE_PERMISSIONS[roleId]`, `k` MUST be added to `policy.permissions`.

### 2.3 `getRolePolicies()` Read-Through & Self-Heal Flow

1. **Redis hit**: Parse with `RolePoliciesRegistrySchema.parse()`, run `reconcileRolePolicies(parsed)`.
   - If `changed === false` → return immediately (O(1) hot path).
   - If `changed === true` → update Redis `auth:role_policies` and trigger best-effort ERPNext Note sync (logging structured warning on failure), then return reconciled registry.
2. **Redis miss → ERPNext fetch**: Query `Note` filtered by `title = nutrishift_role_policies`, ordered by `modified desc`, `limit_page_length = 1`.
   - If found → parse, run `reconcileRolePolicies(parsed)`, write to Redis, and if `changed === true`, persist reconciled JSON back to that exact `Note` (`notes[0].name`).
   - If not found → call `bootstrapRolePoliciesInERPNext()` guarded by atomic Redis NX lock (`auth:role_policies:bootstrap_lock`, EX 15s), writing `INITIAL_ROLE_POLICIES` (each stamped with `knownPermissions: [...PERMISSION_KEYS]`).
3. **ERPNext unavailable fallback**: Log structured warning with context and return `INITIAL_ROLE_POLICIES`.

### 2.4 `updateRolePolicyAction(input)` Mutation Validation

- If `parsed.roleId === SUPER_ADMIN_ROLE_ID`:
  - Reject immediately with localized error from `SETTINGS_COPY.privileges.superAdminImmutable` (or if any key of `PERMISSION_KEYS` is absent, reject). Since all permissions on `admin` are immutable per Spec 023, any revocation attempt fails loud with `{ success: false, error }`.
- For non-admin roles:
  - Validate every permission against `PermissionKeySchema`.
  - Stamp `knownPermissions: [...PERMISSION_KEYS]` on the updated `RolePolicy` before persisting via `saveRolePolicies()`.
  - `saveRolePolicies()` queries existing Note with `order_by=modified desc&limit_page_length=1` so updates always target the same latest document read by `getRolePolicies()`.
