# Quickstart Validation Guide: RBAC Super Admin Enforcement & Policy Catalog Reconciliation

**Feature**: `080-rbac-superadmin-policy-reconciliation`  
**References**: [`spec.md`](./spec.md) · [`data-model.md`](./data-model.md) · [`contracts/rbac-reconciliation.contract.ts`](./contracts/rbac-reconciliation.contract.ts)

---

## Prerequisites

- Node.js 20+, `pnpm` installed
- Local `.env.local` configured with `ERPNEXT_URL`, `ERPNEXT_ADMIN_API_KEY`, `ERPNEXT_ADMIN_API_SECRET`, and `REDIS_URL` (for live verification; unit tests run fully isolated with mocks)

---

## 1. Automated Unit Test Scenarios

Run the targeted RBAC test suites once implemented:

```bash
pnpm vitest run src/modules/auth/domain/__tests__/policy-reconciliation.test.ts
pnpm vitest run src/modules/auth/application/__tests__/permission-engine.test.ts
pnpm vitest run src/modules/auth/infrastructure/__tests__/role-policy.repo.test.ts
pnpm vitest run src/modules/auth/application/__tests__/role-policies.action.test.ts
```

### Expected Outcomes

| Scenario | Verified Invariant |
|---|---|
| Stale 27-key legacy snapshot (no `knownPermissions`) | `reconcileRolePolicies()` adds the 6 Feature 054/055 keys (`clinical:inbody:read`, `clinical:service_reports:*`) to `admin`, `clinic_manager`, `dietitian`, `receptionist`, `nurse` per `DEFAULT_ROLE_PERMISSIONS`, returns `changed: true`, and stamps `knownPermissions` |
| Intentional revocation preserved | Revoking `financial:refunds:execute` from `clinic_manager` (or `clinical:inbody:read` from `receptionist` when present in `knownPermissions`) is NOT undone on subsequent reconciliation |
| Future permission added to catalog | Adding a synthetic new key to `catalogKeys` + `defaultRolePermissions` grants it only to matching roles while preserving all prior revocations |
| Reconciliation idempotency | Re-running `reconcileRolePolicies()` on an already reconciled registry returns `changed: false` |
| Super Admin resolution (not impersonating) | `resolveEffectivePermissions(userId, 'admin', false)` returns every key in `PERMISSION_KEYS`, even when persisted `admin` policy is stale or user has `customRevoked` overrides |
| Impersonation safety | `resolveEffectivePermissions(userId, 'receptionist', true)` and `resolveEffectivePermissions(userId, 'admin', true)` do NOT grant Super Admin bypass and strip all `RESTRICTED_IMPERSONATION_PERMISSIONS` |
| Deterministic Note query + NX lock | `getRolePolicies()` and `saveRolePolicies()` query ERPNext with `order_by=modified desc` and `limit_page_length=1`; concurrent cold bootstrap acquires Redis NX lock |
| Super Admin mutation lock | `updateRolePolicyAction({ roleId: 'admin', permissions: [...] })` rejects revocation and returns localized Arabic error from `src/copy/settings.ts` |

---

## 2. Full Project Verification Gate

Before marking implementation complete, run the mandatory repository verification gate:

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

All four commands MUST exit `0` with zero warnings or errors.

---

## 3. Manual End-to-End Verification (Local Dev Server)

1. Start the dev server: `pnpm dev`
2. Sign in as a Super Admin account (e.g. `mahmoud.mostafa20132013@gmail.com`).
3. Navigate to `/admin/patients/[id]/inbody` and `/admin/services/reports`:
   - **Expected**: Page renders cleanly with zero `[Permission Guard] Access denied` errors.
4. Navigate to `/admin/settings/privileges`:
   - Select `مدير النظام (Super Admin)` (`admin`):
     - **Expected**: All 33 permissions across Clinical, Financial, Catalog, and Admin domains show checked and locked (`disabled`).
   - Select `موظف الاستقبال` (`receptionist`):
     - **Expected**: `clinical:inbody:read` and `clinical:service_reports:create` are enabled automatically from catalog reconciliation.
     - Toggle one permission OFF, click Save, reload the page:
     - **Expected**: The revoked permission remains OFF after reload (revocation preserved).
5. Start **View As / Impersonation** for `receptionist` or `accountant`:
   - **Expected**: Impersonation banner appears, `accountant` is denied `clinical:inbody:read`, and all `RESTRICTED_IMPERSONATION_PERMISSIONS` remain blocked.
   - Exit impersonation and confirm full Super Admin access is restored.
