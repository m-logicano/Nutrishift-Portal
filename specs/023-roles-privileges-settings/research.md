# Research & Architecture Review: Roles, Privileges, and General Settings with Impersonation

**Feature Branch**: `023-roles-privileges-settings`  
**Date**: 2026-11-05  
**Context**: Next.js 16 App Router, Auth.js v5 (NextAuth beta), ERPNext Healthcare v15, Redis 6379, TypeScript 5.x `strict: true`.

---

## 1. Industry Standards for Roles & Privileges Centralization

### 1.1 Access Control Paradigms Review

In enterprise healthcare applications and multi-tenant SaaS platforms, access control typically evolves across four paradigms:

| Paradigm | Description | Strengths | Weaknesses | Fit for Nutrishift |
|---|---|---|---|---|
| **Simple Role-Based (Current State)** | Hardcoded string checks (`role === 'admin' \|\| role === 'receptionist'`) | Trivial to implement | Rigid, unscalable, requires code deployments to change permissions, cannot customize roles | ❌ Unacceptable for production growth |
| **Granular RBAC (NIST Standard)** | Users are assigned Roles; Roles are granted discrete Permissions (`resource:action`) | Highly auditable, simple mental model for clinic managers, dynamic assignment | Cannot express dynamic contextual rules (e.g., "only edit patient if assigned to doctor") | ✅ **Primary Foundation** |
| **Attribute-Based (ABAC) / Policy-Based (PBAC)** | Rules evaluate Subject, Resource, Action, and Environmental attributes (time, branch, status) | Extremely fine-grained, supports complex clinical ownership | Difficult to visualize in a simple UI matrix, higher cognitive load | ✅ **Selective Layering (Subject Conditions)** |
| **Relationship-Based (ReBAC - Google Zanzibar)** | Graph of subject-relation-object tuples | Ideal for trillion-scale document sharing (Google Docs) | Massive infrastructure complexity, excessive for single-tenant clinic | ❌ Overkill |

**Conclusion**: The optimal industry pattern for clinical systems (adopted by Epic Systems, AthenaHealth, and Stripe) is **Hierarchical Granular RBAC with Contextual Conditions** (often termed **Hybrid RBAC + ABAC**).

---

### 1.2 Canonical Permission Syntax & Taxonomy

Permissions must follow a standard colon-delimited hierarchical notation:
```text
[domain]:[resource]:[action]
```

#### Taxonomy Breakdown for Nutrishift:

1. **Clinical Domain (`clinical:`)**:
   - `clinical:appointments:read` — View appointments calendar and queues
   - `clinical:appointments:create` — Book new clinical appointments
   - `clinical:appointments:reschedule` — Move or modify appointment slots
   - `clinical:appointments:cancel` — Cancel appointments
   - `clinical:queue:call` — Call next patient into examination room
   - `clinical:queue:manage` — Reorder, hold, or adjust live queue entries
   - `clinical:medical_records:read` — View patient clinical notes, dietary plans, InBody tests
   - `clinical:medical_records:write` — Create or update patient clinical notes and prescriptions
   - `clinical:medical_records:export` — Export medical files and histories

2. **Financial Domain (`financial:`)**:
   - `financial:invoices:read` — View patient invoices and billing ledgers
   - `financial:invoices:create` — Issue invoices for services and packages
   - `financial:payments:collect` — Collect cash, card, or transfer payments
   - `financial:refunds:execute` — Process payment refunds or invoice voids (High Risk)
   - `financial:closeout:submit` — Submit cashier daily cash closeout / shift closure
   - `financial:closeout:audit` — Review and approve cashier shift reconciliations
   - `financial:accruals:view` — View practitioner commission balances
   - `financial:reports:export` — Download financial ledgers and tax reports

3. **Catalog & Services Domain (`catalog:`)**:
   - `catalog:services:read` — View clinical services catalog
   - `catalog:services:manage` — Add, edit, or disable services and pricing
   - `catalog:packages:manage` — Configure bundles, subscription packages, and durations
   - `catalog:practitioners:customize` — Configure doctor-specific overrides and commission contracts

4. **General Settings & Administration Domain (`admin:`)**:
   - `admin:settings:general` — View and edit clinic operating hours, defaults, and presets
   - `admin:settings:privileges` — View and edit the Roles & Privileges matrix (Super Admin only)
   - `admin:settings:staff_roles` — Assign roles and permission overrides to staff accounts
   - `admin:settings:audit_logs` — View system security audit logs
   - `admin:ops:telemetry` — View server operations, Redis telemetry, and database latency
   - `admin:impersonation:assume` — Impersonate other roles or staff for testing/support (Admin only)

---

### 1.3 Risk Categorization & Visual Encoding

In modern administration consoles, permissions are classified into three risk tiers:
- 🟢 **Standard / Read**: Safe inspection and basic operations (e.g. view appointments, view catalog).
- 🟡 **Operational / Write**: Data creation and workflow updates (e.g. book appointment, update patient note).
- 🔴 **Sensitive / Financial / Destructive**: Financial refunds, deleting records, altering system security, or viewing global revenue.

The Privileges Matrix UI will visually badge and group these tiers, requiring explicit confirmation when granting sensitive capabilities.

---

## 2. Framework Evaluation for Next.js 16 & TypeScript

We evaluated three potential architectural frameworks for implementing dynamic authorization in Nutrishift:

### 2.1 Option A: CASL (`@casl/ability` & `@casl/react`)

- **What it is**: The most established isomorphic authorization library for JavaScript/TypeScript.
- **Bundle Impact**: ~8-12 KB, zero heavy transitive dependencies.
- **How it works**:
  ```typescript
  import { defineAbility } from '@casl/ability';

  export function defineAbilityFor(user: NutriUser, rolePolicy: RolePolicy) {
    return defineAbility((can, cannot) => {
      // Grant permissions from role policy
      for (const perm of rolePolicy.permissions) {
        const [domain, resource, action] = perm.split(':');
        can(action, resource);
      }
      // Contextual conditions
      can('manage', 'Appointment', { doctorId: user.id });
      // Impersonation constraints
      if (user.isImpersonating) {
        cannot('manage', 'RolePolicy');
        cannot('manage', 'ClinicDefaults');
      }
    });
  }
  ```
- **Strengths**:
  - Isomorphic: identical evaluation in Server Actions, React Server Components (RSC), and Client Components.
  - Native support for subject conditions and inverted rules (`cannot`).
  - Huge ecosystem with `@casl/react` providing `<Can I="..." a="...">` components.
- **Weaknesses**:
  - Requires translating string notation `domain:resource:action` into CASL tuples or defining custom action-subject mappings.

---

### 2.2 Option B: External Policy Microservice (Cerbos / Oso / Permify)

- **What it is**: Standalone gRPC/REST daemon that parses YAML or custom policy DSL files.
- **Evaluation**:
  - *Pros*: Completely decouples policies from application code; works across heterogeneous languages.
  - *Cons*:
    - Requires spinning up a separate sidecar container in local development and production.
    - Adds network RPC latency (1-5ms per check) on every Server Action or RSC render.
    - Immense operational overhead for a self-contained clinic portal that already operates on ERPNext and Redis.
- **Verdict**: ❌ Rejected as over-engineered and detrimental to local developer velocity.

---

### 2.3 Option C: Hybrid Native Type-Safe Policy Engine (Recommended)

- **What it is**: A pure TypeScript domain policy engine built specifically for Nutrishift, inspired by CASL and AWS IAM principles, with compile-time type safety:
  - Strongly typed `PermissionKey` union derived from a single canonical registry `PERMISSION_CATALOG`.
  - Isomorphic evaluation functions:
    - Server: `requirePermission(permission: PermissionKey)` (throws `UnauthorizedError` with audit log).
    - RSC: `hasPermission(session, permission: PermissionKey): boolean`.
    - Client: `usePermission(permission: PermissionKey)` and `<PermissionGate permission="...">`.
  - Persistence in ERPNext (Constitution Principle IV) via a centralized `Note` or configuration DocType with JSON schema validation.
  - Sub-millisecond caching in Redis: `auth:role_policies` (hash) and `auth:user_overrides:{userId}` with instant tag revalidation (`revalidateTag('permissions')`).
  - Seamless CASL integration: can optionally instantiate an in-memory CASL Ability if complex attribute conditions (`{ doctorId: session.userId }`) are required.

**Verdict**: ✅ **Selected**. Provides 100% type safety, zero external container dependencies, instant execution, and strict alignment with Nutrishift's architectural principles.

---

## 3. Role Impersonation Architecture ("View As")

### 3.1 Industry Precedents & Best Practices

| Platform | Impersonation Model | Safeguards |
|---|---|---|
| **Stripe** | "View As" test mode in Dashboard | Clear banner; read-only simulations; cannot access banking settings |
| **AWS** | AssumeRole (`sts:AssumeRole`) | Temporary credentials (15-60 min); original IAM caller embedded in CloudTrail |
| **Laravel (`impersonate`)** | Session swap with `impersonated_by` | Session flag; middleware blocks modifying other admins; exit button |
| **GitHub Enterprise** | Site Admin "User Impersonation" | Audited in security log; cannot modify organization billing or credentials |

---

### 3.2 Nutrishift Impersonation Security Architecture

```
                                  [Admin Session]
                                         │
                         Clicks "View As Receptionist"
                                         │
                                         ▼
                      ┌─────────────────────────────────────┐
                      │    POST /api/auth/impersonate       │
                      │  - Verify caller is true 'admin'     │
                      │  - Block if already impersonating   │
                      │  - Issue signed JWT / Session Token │
                      └─────────────────────────────────────┘
                                         │
                                         ▼
                 ┌───────────────────────────────────────────────┐
                 │ Effective Session Context:                    │
                 │ - user.role: 'receptionist'                   │
                 │ - user.permissions: [receptionist perms]      │
                 │ - impersonation: {                            │
                 │     actorId: 'admin@nutri-shift.com',         │
                 │     assumedRole: 'receptionist',              │
                 │     assumedUserId?: 'staff-003',              │
                 │     startedAt: 1730841600                     │
                 │   }                                           │
                 └───────────────────────────────────────────────┘
                                         │
        ┌────────────────────────────────┴────────────────────────────────┐
        ▼                                                                 ▼
[UI Layer]                                                        [Server Action Layer]
- Renders sticky amber banner across viewport:                    - Any action checks `session.impersonation`:
  "⚠️ وضع المحاكاة: تتصفح بصلاحية [مكتب الاستقبال]"               - IF action is in RESTRICTED_IMPERSONATION_ACTIONS:
  [زر أحمر بارز: إنهاء وضع المحاكاة]                                 THEN FAIL LOUD: `ERR_IMPERSONATION_FORBIDDEN`
- Hides admin-only navigation links & buttons                     - IF mutating action allowed:
                                                                    Log audit with `actor_id: admin` + `on_behalf_of: staff`
```

### 3.3 Restricted Actions During Impersonation (Non-Negotiable)

While impersonating, the following operations are strictly blocked:
1. `admin:settings:privileges` — Editing roles or permissions.
2. `admin:settings:staff_roles` — Modifying staff accounts, passwords, or permissions.
3. `admin:impersonation:assume` — Nested impersonation (impersonating someone while already impersonating).
4. `financial:closeout:audit` — Final managerial approval of financial books.
5. Deleting core system records or modifying system integrations.

---

## 4. Sidebar Information Architecture: "الإعدادات العامة والتحكم"

### 4.1 Current Layout vs Proposed Layout

#### Current Layout (`AdminSidebar.tsx`):
- "العمليات والمتابعة اليومية" (Dashboard, Appointments, Queue, Patients)
- "الشؤون المالية والخزينة" (Financial Hub)
- "الخطط والمستندات الطبية" (Clinical Vault)
- "كتالوج الخدمات والباقات" (Catalog Hub)
- "إدارة النظام والعمليات" (Scattered `/admin/settings` single page + `/admin/ops`)

#### Proposed Layout (Unified & Modular):
Rename and elevate the final group to:
**"الإعدادات العامة والتحكم" (General Settings & System Administration)**
- **Item 1: الإعدادات العامة للعيادة** (`/admin/settings`)
  - Sub-item: `القيم الافتراضية والتشغيل` (`/admin/settings` or `/admin/settings/general`)
  - Sub-item: `مصفوفة الأدوار والصلاحيات` (`/admin/settings/privileges`)
  - Sub-item: `إدارة الطاقم والأدوار` (`/admin/settings/staff`)
  - Sub-item: `سجل العمليات والأمان` (`/admin/settings/audit`)
- **Item 2: حالة العمليات والخوادم** (`/admin/ops`)

This strictly respects Constitution Principle V & VIII:
- **Nested Routes Over Query Tabs**: Distinct URLs for distinct domain views (`/admin/settings/privileges`, `/admin/settings/staff`, etc.).
- **No Presentation-Coupled Names**: Named by business domain, not presentation widgets.

---

## 5. Persistence Strategy (Constitution Principle IV)

In accordance with **Principle IV: Non-Destructive External Integration**:
- We do NOT modify core ERPNext Frappe DocTypes or tables directly with SQL.
- We persist the role policies and staff overrides in ERPNext using a dedicated JSON configuration stored in an ERPNext `Note` titled `nutrishift_role_policies` (similar to how `nutrishift_clinic_defaults` is successfully implemented).
- Redis acts as the high-speed read cache (`auth:role_policies`), with a TTL of 24 hours and immediate revalidation on update.
- System fallback: If ERPNext is unreachable during reads, Redis serves the cached policy; if Redis is cold, predefined code defaults (`DEFAULT_ROLE_POLICIES`) are used safely.

---

## 6. Summary of Architectural Decisions

1. **Paradigm**: Granular RBAC (`domain:resource:action`) with contextual condition evaluation.
2. **Engine**: Pure TypeScript typed policy engine with optional CASL integration, zero external daemon overhead.
3. **Impersonation**: Cryptographically tagged session with sticky top banner, elevation blocks, and dual-identity audit logging.
4. **Sidebar & Routing**: Elevated "الإعدادات العامة والتحكم" main category with dedicated App Router nested sub-routes.
5. **Storage**: Non-destructive ERPNext JSON config + Redis caching + Zod schema validation.
