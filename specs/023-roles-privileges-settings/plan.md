# Implementation Plan: 023-roles-privileges-settings

**Branch**: `023-roles-privileges-settings` | **Date**: 2026-11-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/023-roles-privileges-settings/spec.md`

---

## 1. Summary

This feature delivers:
1. **Sidebar Restructuring**: Elevating "الإعدادات العامة والتحكم" (General Settings & System Administration) to a primary category in `AdminSidebar.tsx` with dedicated nested App Router sub-routes (`/admin/settings`, `/admin/settings/privileges`, `/admin/settings/staff`, `/admin/settings/audit`).
2. **Centralized Dynamic Privileges Matrix (RBAC + Contextual Conditions)**: A high-performance, typed authorization engine (`domain:resource:action`) stored non-destructively in ERPNext (Constitution Principle IV) and cached in Redis, accompanied by an interactive permissions matrix view in the admin portal.
3. **Admin Role Impersonation Engine ("View As")**: Allowing administrators to temporarily view and test the clinic portal under any role or staff identity, complete with a persistent top warning banner, elevation blockers, and immutable security audit logging.

---

## 2. Technical Context

- **Language/Version**: TypeScript 5.x (`strict: true` non-negotiable)
- **Primary Dependencies**: Next.js 16 (App Router, Turbopack, React 19), Auth.js v5 (NextAuth beta), Zod, Lucide React, Tailwind CSS 4, shadcn/ui
- **Storage**: ERPNext Healthcare v15 REST API (persisting role policies via standard Note JSON config), Redis 6379 (sub-millisecond permission cache & versioning)
- **Testing**: Vitest (`pnpm test`) with co-located unit and integration tests
- **Target Platform**: Node.js 20+ / Modern Web Browsers (Chrome, Edge, Safari, Firefox)
- **Project Type**: Full-stack Next.js Web Application (Clinical/Healthcare SaaS)
- **Performance Goals**: Sub-millisecond permission checks (<1ms in-memory/Redis), <200ms page load for privileges matrix, zero layout shift on impersonation banner
- **Constraints**: No monkey-patching ERPNext schemas (Principle IV), nested routes over in-page tabs for independent views (Principle V & VIII), strict fail-loud error boundaries (Principle I)
- **Scale/Scope**: ~10 clinic roles, 30+ granular permissions, 50+ staff accounts, instant real-time invalidation across horizontal instances

---

## 3. Constitution Check

*GATE: Must pass before Phase 0 research. Re-evaluated post-design.*

| Principle | Status | Justification / Implementation Mechanism |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | All denied actions throw structured `UnauthorizedError` with explicit permission key. Impersonation elevation attempts immediately abort with `ERR_IMPERSONATION_RESTRICTED`. No silent nullish fallbacks (`?? false`). |
| **II. No Hardcoded Values** | ✅ PASS | All permission keys, taxonomy domains, risk levels, Arabic strings, and messages are centralized in `src/config/permissions.ts` and `src/copy/settings.ts`. |
| **III. Plan Before Act** | ✅ PASS | Comprehensive specification (`spec.md`), research (`research.md`), data model (`data-model.md`), contracts (`contracts/`), and validation quickstart (`quickstart.md`) created before touching codebase. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Role policies are saved as a structured JSON payload inside an ERPNext `Note` titled `nutrishift_role_policies`. No core Frappe DocTypes or tables are modified. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Settings sub-views are distinct Next.js App Router sub-routes (`/admin/settings/privileges`, `/admin/settings/staff`, etc.), completely decoupled from reusable presentation widgets in `src/components/ui/`. |
| **VI. Strict Type Safety & Zod Validation** | ✅ PASS | Zero `any`. All payloads (role updates, staff assignments, impersonation requests) are validated at the boundary using Zod schemas. |
| **VII. Test-Driven Verification Gate** | ✅ PASS | Co-located unit and integration tests written for permission evaluation and impersonation guards. Verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## 4. Project Structure & File Layout

```text
Nutrishift-Portal/
├── specs/023-roles-privileges-settings/
│   ├── spec.md                     # Feature specification & user stories
│   ├── research.md                 # Industry standards & framework evaluation
│   ├── data-model.md               # Schemas, entity relationships & state transitions
│   ├── quickstart.md               # End-to-end validation scenarios & run commands
│   ├── contracts/
│   │   ├── permissions.contract.ts # Typed capabilities & engine service contract
│   │   ├── impersonation.contract.ts # Impersonation service contract
│   │   └── settings.contract.ts    # Settings views & component contracts
│   └── plan.md                     # This master plan
│
├── src/
│   ├── app/
│   │   └── admin/
│   │       ├── layout.tsx          # Injects sticky ImpersonationBanner if active
│   │       └── settings/
│   │           ├── layout.tsx      # General Settings sub-navigation bar
│   │           ├── page.tsx        # Overview & Clinic Defaults
│   │           ├── privileges/
│   │           │   └── page.tsx    # Dynamic Roles & Privileges Matrix View
│   │           ├── staff/
│   │           │   └── page.tsx    # Staff Members, Roles & Quick Impersonation
│   │           └── audit/
│   │               └── page.tsx    # Security & Configuration Audit Log
│   │
│   ├── components/
│   │   ├── admin/
│   │   │   ├── AdminSidebar.tsx    # Upgraded sidebar with "الإعدادات العامة والتحكم"
│   │   │   ├── settings/
│   │   │   │   ├── PrivilegesMatrixTable.tsx  # Dynamic interactive matrix
│   │   │   │   ├── StaffRoleAssignmentModal.tsx # Role assignment & overrides dialog
│   │   │   │   └── ImpersonationBanner.tsx     # Sticky top notification bar
│   │   │   └── auth/
│   │   │       └── PermissionGate.tsx         # Client-side declarative permission wrapper
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── domain/
│   │   │   │   ├── permissions.types.ts       # PermissionKey, RolePolicy schemas
│   │   │   │   └── impersonation.types.ts     # ImpersonationSession schema
│   │   │   ├── application/
│   │   │   │   ├── permission-engine.ts       # Core evaluation & resolution logic
│   │   │   │   ├── impersonation.service.ts   # Start/stop impersonation & guards
│   │   │   │   └── role-policies.action.ts    # Server actions for updating matrix
│   │   │   └── infrastructure/
│   │   │       └── role-policy.repo.ts        # ERPNext Note persistence + Redis caching
│   │
│   ├── config/
│   │   └── permissions.ts          # Central permission catalog, default roles, risk levels
│   └── copy/
│       └── settings.ts             # Arabic labels, descriptions, and alert copy
│
└── test/
    └── modules/
        └── auth/
            ├── permissions.test.ts # Unit tests for capability checks & overrides
            └── impersonation.test.ts # Unit tests for impersonation lifecycle & blockers
```

---

## 5. Execution Workflow & Implementation Stages

### Stage 1: Core Configuration & Domain Typing
- Define `src/config/permissions.ts` with all 28 granular permission definitions categorized by domain and risk.
- Define `src/copy/settings.ts` with all Arabic copy for domains, permissions, and tooltips.
- Define domain models and Zod schemas in `src/modules/auth/domain/permissions.types.ts`.

### Stage 2: Policy Engine & Non-Destructive Persistence
- Build `src/modules/auth/infrastructure/role-policy.repo.ts`:
  - Read/Write to ERPNext Note (`nutrishift_role_policies`).
  - Redis cache `auth:role_policies` with TTL and tag invalidation.
- Build `src/modules/auth/application/permission-engine.ts`:
  - `getEffectivePermissions(session)`
  - `hasPermission(session, permission)`
  - `requirePermission(permission)` (Fail Loud server guard)
- Write unit tests in `test/modules/auth/permissions.test.ts`.

### Stage 3: Impersonation Service & Sticky Banner
- Build `src/modules/auth/application/impersonation.service.ts`:
  - `startImpersonation(targetRole, targetUserId)`
  - `exitImpersonation()`
  - `assertNotImpersonating(actionName)`
- Build `src/components/admin/settings/ImpersonationBanner.tsx`:
  - Sticky viewport-top banner with warning styling and instant "إنهاء المحاكاة" button.
- Integrate banner into `src/app/admin/layout.tsx`.
- Write unit tests in `test/modules/auth/impersonation.test.ts`.

### Stage 4: Sidebar Elevation & General Settings Nested Sub-Routes
- Upgrade `src/components/admin/AdminSidebar.tsx`:
  - Replace legacy scattered settings with "الإعدادات العامة والتحكم".
  - Add sub-items for Clinic Defaults, Privileges Matrix, Staff Roles, and Audit Log.
- Create sub-routes:
  - `src/app/admin/settings/layout.tsx`: Tab-bar sub-navigation with active indicators.
  - `src/app/admin/settings/privileges/page.tsx`: Matrix grid with domain accordions and toggle switches.
  - `src/app/admin/settings/staff/page.tsx`: Staff list, role assignments, overrides modal, and quick "معاينة كـ" action.
  - `src/app/admin/settings/audit/page.tsx`: Audit trail viewer.

### Stage 5: Verification Gate
- Run `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- Zero errors, zero warnings.

---

## 6. Complexity Tracking

No constitution violations detected. Standard repository pattern and non-destructive ERPNext persistence are used throughout.
