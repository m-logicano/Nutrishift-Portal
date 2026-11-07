# Feature Specification: 023-roles-privileges-settings

**Feature Branch**: `023-roles-privileges-settings`  
**Created**: 2026-11-05  
**Status**: Ready for Planning / Plan Phase Active  
**Input**: Privileges settings view, general settings main category in sidebar, industry standard centralized roles and privileges system, dynamic scalable architecture, and admin role impersonation.

---

## 1. Executive Summary & Business Goals

Nutrishift Clinic Portal requires a centralized, dynamic, scalable role-based authorization and privileges management system, paired with a unified "General Settings" navigation hub in the administration console and an administrator role impersonation engine.

Currently, user permissions in the portal are coarse-grained, hardcoded to three string roles (`admin`, `receptionist`, `dietitian`) in authentication guards, and settings are scattered across disconnected components on a single monolithic settings page. This feature achieves:
1. **Unified General Settings Hub**: Restructures sidebar navigation by creating a prominent "الإعدادات العامة والتحكم" (General Settings & System Administration) main category with dedicated nested App Router sub-routes:
   - `/admin/settings` (القيم الافتراضية والتشغيل - General Clinic Defaults & Operations)
   - `/admin/settings/privileges` (مصفوفة الأدوار والصلاحيات - Dynamic Privileges Matrix)
   - `/admin/settings/staff` (إدارة الطاقم وتعيين الأدوار - Staff Role Assignments & Overrides)
   - `/admin/settings/audit` (سجل الأمان والعمليات - Security Audit Trail)
2. **Dynamic & Scalable Role-Based Access Control (RBAC + Conditions)**:
   - Industry-standard granular permission catalog (`domain:resource:action`) spanning Clinical, Financial, Operational, and Administrative domains.
   - Centralized role profiles (predefined system roles + custom roles) with an interactive privileges matrix UI allowing clinic administrators to toggle specific permissions per role.
   - Real-time caching in Redis with ERPNext persistent backup (adhering to Constitution Principle IV: non-destructive integration).
   - Uniform authorization guards for Server Components, Server Actions, API routes, and Client UI components.
3. **Admin Role Impersonation Engine ("View As Role/User")**:
   - Enables verified administrators to seamlessly impersonate any role (e.g., Receptionist, Dietitian) or specific staff member to inspect their UI workflow, troubleshoot errors, and verify permissions.
   - Emits an unmistakable, persistent top banner indicating active impersonation mode with an instant "Exit Impersonation" action.
   - Strictly prevents privilege escalation and blocks destructive administrative actions while in impersonation mode.
   - Complete audit logging of impersonation lifecycle events and actions taken during impersonation.

---

## 2. User Scenarios & Prioritized User Stories

### User Story 1 - General Settings Navigation Hub & Sub-Routes (Priority: P1)

**Description**: As a clinic administrator or manager, I want "General Settings" to be an elevated top-level category in the admin sidebar that cleanly separates clinic defaults, privileges, staff roles, and audit logs into dedicated, bookmarkable nested routes.

**Why this priority**: Solves the immediate information architecture chaos. Replaces monolithic cluttered settings with modular, maintainable, bookmarkable App Router views (Constitution Principle V & VIII).

**Independent Test**:
- Open `/admin/dashboard`, verify sidebar has "الإعدادات العامة والتحكم" group with nested links.
- Navigate to `/admin/settings`, `/admin/settings/privileges`, `/admin/settings/staff`, and `/admin/settings/audit`. Each loads cleanly with fast server-side rendering and dedicated metadata.

**Acceptance Scenarios**:
1. **Given** an admin logged into the admin portal, **When** they view the sidebar, **Then** they see the main category "الإعدادات العامة والتحكم" with sub-items for Clinic Defaults, Privileges Matrix, Staff Roles, and Audit Log.
2. **Given** a non-admin user (e.g., receptionist), **When** they view the sidebar, **Then** administrative sub-items (Privileges, Staff Roles, Audit Log) are hidden based on granular permissions.
3. **Given** an admin accessing `/admin/settings/privileges`, **When** the page renders, **Then** it renders within the admin layout without page flickers or broken tabs.

---

### User Story 2 - Dynamic Privileges Matrix & Role Management (Priority: P1)

**Description**: As a clinic administrator, I want to view a categorized matrix of system permissions across all clinic roles, toggle individual permissions on or off, and have the changes immediately take effect across the entire portal without code deployments.

**Why this priority**: Replaces hardcoded role checks with dynamic, scalable authorization necessary for growing clinic operations and multi-practitioner workflows.

**Independent Test**:
- Open `/admin/settings/privileges`.
- Toggle the permission `financial:refunds:execute` for the `receptionist` role to OFF and click "حفظ التغييرات".
- Attempting to issue a refund as a receptionist is immediately blocked both in the UI and at the Server Action boundary.

**Acceptance Scenarios**:
1. **Given** an administrator on `/admin/settings/privileges`, **When** the page loads, **Then** permissions are visually grouped by domain (Clinical, Financial, Operational, Admin) with Arabic titles, descriptions, and risk badges (قراءة، تعديل، إجراء مالي حرج).
2. **Given** an admin toggling permissions for a role, **When** they submit the changes, **Then** payload is validated via Zod, saved to ERPNext configuration, Redis cache is invalidated, and an audit entry is created.
3. **Given** a modified role policy, **When** a staff member with that role performs a server action, **Then** the action enforces the updated permissions immediately.

---

### User Story 3 - Administrator Role Impersonation ("View As") (Priority: P2)

**Description**: As a system administrator, I want to temporarily "view as" another role or specific staff member so that I can audit what they see, test their assigned permissions, and diagnose issues without sharing passwords.

**Why this priority**: Essential for operational verification, UX testing, and clinic tech support.

**Independent Test**:
- From `/admin/settings/staff` or the top bar profile menu, click "معاينة بصلاحية موظف استقبال" (View as Receptionist).
- Confirm the persistent warning banner appears at the top: "⚠️ وضع المحاكاة نشط: تتصفح حالياً بصلاحية [مكتب الاستقبال]".
- Verify admin-only routes and buttons disappear from the UI.
- Click "إنهاء وضع المحاكاة" (Exit Impersonation), and immediately return to the authentic administrator session.

**Acceptance Scenarios**:
1. **Given** an authenticated admin, **When** they select "معاينة كأخصائي تغذية", **Then** the session context adopts the dietitian role's permissions, an impersonation cookie/token is signed, and an audit event is logged.
2. **Given** an active impersonation session, **When** the user attempts an administrative action (e.g., editing privileges, deleting accounts), **Then** the action is rejected with `ERR_IMPERSONATION_RESTRICTED` (Fail Loud).
3. **Given** an active impersonation session, **When** the admin clicks "إنهاء المحاكاة", **Then** the impersonation state is cleared, full admin privileges are restored, and an audit event is recorded.

---

### User Story 4 - Staff Role Assignments & Overrides (Priority: P2)

**Description**: As a clinic administrator, I want to manage staff members' assigned roles, view their active capabilities, and optionally grant or revoke specific capability overrides per user.

**Why this priority**: Enables fine-grained clinic management (e.g., allowing a senior receptionist to perform billing closeout without granting them full admin access).

**Independent Test**:
- Open `/admin/settings/staff`.
- Assign a staff member to `receptionist` and grant the override `financial:invoices:export`.
- Verify the staff member's resolved permissions contain the extra capability.

**Acceptance Scenarios**:
1. **Given** an admin on `/admin/settings/staff`, **When** reviewing a staff user, **Then** their assigned role, effective permissions count, and any user-specific overrides are clearly displayed.
2. **Given** a change to a staff user's role, **When** saved, **Then** their cached permission context is evicted from Redis, forcing fresh resolution on their next request.

---

## 3. Edge Cases & Boundary Handling

1. **Self-Lockout Prevention**:
   - An administrator CANNOT revoke `admin:settings:privileges` or `admin:settings:manage` from the `admin` / `super_admin` role.
   - Any attempt to remove core administrative privileges from the system admin role returns a validation error `ERR_CANNOT_REVOKE_SUPER_ADMIN_CAPABILITY`.
2. **Nested Impersonation Prevention**:
   - While in impersonation mode, the "View As" action is completely disabled and blocked at the API level.
3. **Stale Permission Cache**:
   - When a role policy is updated, a Redis pub/sub message or version counter (`auth:permissions:version`) is incremented, ensuring zero stale permission reads across horizontally scaled server instances.
4. **Impersonation Expiration**:
   - Impersonation tokens expire after 30 minutes of idle time. If an expired token is detected, the session gracefully drops back to the underlying admin identity.
5. **Database / ERPNext Downtime**:
   - If ERPNext is temporarily unreachable when updating permissions, the server action fails loud with a clear error; Redis fallback preserves the last known valid policy for read operations to prevent clinic downtime.

---

## 4. Functional Requirements Matrix

- **FR-001**: System MUST provide a unified "الإعدادات العامة والتحكم" category in `AdminSidebar.tsx` with nested routes `/admin/settings`, `/admin/settings/privileges`, `/admin/settings/staff`, and `/admin/settings/audit`.
- **FR-002**: System MUST define an exhaustive, typed catalog of permissions formatted as `[domain]:[resource]:[action]` covering clinical, financial, operational, and administrative capabilities.
- **FR-003**: System MUST provide predefined role templates (`admin`, `clinic_manager`, `dietitian`, `receptionist`, `nurse`, `accountant`) with sensible clinical defaults.
- **FR-004**: System MUST render an interactive Privileges Matrix view allowing administrators to view and toggle permissions per role with visual severity indicators.
- **FR-005**: System MUST persist role policies and overrides in ERPNext non-destructively using a dedicated configuration Note/DocType, backed by a sub-millisecond Redis cache.
- **FR-006**: System MUST provide isomorphic authorization helpers:
  - `requirePermission(permission: PermissionKey)` for Server Actions.
  - `hasPermission(session, permission)` for Server Components and route guards.
  - `usePermission(permission)` and `<PermissionGate permission="...">` for Client Components.
- **FR-007**: System MUST provide an Admin Impersonation API and UI flow allowing admins to "View As" any role or staff member.
- **FR-008**: System MUST display a persistent, non-dismissible top notification bar during impersonation with the impersonated identity and an instant "Exit" trigger.
- **FR-009**: System MUST block privilege escalation, security modifications, and destructive admin actions during impersonation.
- **FR-010**: System MUST record immutable audit log entries for all permission updates, role reassignments, and impersonation starts/ends.
