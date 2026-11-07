# Data Model: Roles, Privileges, and General Settings with Impersonation

**Feature Branch**: `023-roles-privileges-settings`  
**Date**: 2026-11-05  

This document details all schemas, entities, relationships, validation rules, and state transitions for the dynamic permissions system, role management, general settings sub-views, and administrator impersonation.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    ROLE_POLICY ||--o{ PERMISSION_CATALOG_ENTRY : contains
    STAFF_USER_ASSIGNMENT }o--|| ROLE_POLICY : assigned_to
    STAFF_USER_ASSIGNMENT ||--o{ PERMISSION_CATALOG_ENTRY : custom_overrides
    IMPERSONATION_SESSION ||--|| STAFF_USER_ASSIGNMENT : targets
    SECURITY_AUDIT_LOG_ENTRY }o--|| STAFF_USER_ASSIGNMENT : logs_activity

    ROLE_POLICY {
        string roleId PK "e.g. 'receptionist'"
        string title "Arabic role title"
        string description "Role responsibilities"
        boolean isSystem "True if default system role"
        string[] permissions "Array of PermissionKeys"
        datetime updatedAt "MariaDB format"
        string updatedBy "Admin user ID"
    }

    STAFF_USER_ASSIGNMENT {
        string userId PK "ERPNext User email/id"
        string fullName "Display name"
        string roleId FK "Assigned RolePolicy"
        boolean active "Account active status"
        string[] customGranted "User-specific extra permissions"
        string[] customRevoked "User-specific denied permissions"
        datetime lastLoginAt "Last active timestamp"
    }

    IMPERSONATION_SESSION {
        string token PK "Cryptographic signed JWT/token"
        string actorId "Authentic Admin user ID"
        string actorEmail "Authentic Admin email"
        string assumedRole "Role being simulated"
        string assumedUserId "Optional specific staff member"
        datetime startedAt "Session commencement"
        datetime expiresAt "TTL cutoff (30 mins max)"
        boolean active "Session valid status"
    }

    SECURITY_AUDIT_LOG_ENTRY {
        string id PK "UUID"
        string eventType "policy_update | impersonate_start | etc"
        string actorId "User who triggered the event"
        string targetId "Entity or role affected"
        json details "Diff of permissions or session info"
        string ipAddress "Request IP"
        datetime timestamp "MariaDB local clinic timestamp"
    }
```

---

## 2. Entity Schemas & Zod Definitions

### 2.1 Permission Domain & Key Schema

```typescript
import { z } from 'zod';

export const PermissionDomainSchema = z.enum([
  'clinical',
  'financial',
  'catalog',
  'admin',
]);

export type PermissionDomain = z.infer<typeof PermissionDomainSchema>;

export const PermissionRiskSchema = z.enum([
  'standard',     // Safe read / basic navigation (Green)
  'operational',  // Data modification / patient workflow (Yellow)
  'critical',     // Financial transactions, security, deletion (Red)
]);

export type PermissionRisk = z.infer<typeof PermissionRiskSchema>;

export const PermissionCatalogEntrySchema = z.object({
  key: z.string(), // e.g., 'financial:refunds:execute'
  domain: PermissionDomainSchema,
  resource: z.string(),
  action: z.string(),
  title: z.string(),
  description: z.string(),
  risk: PermissionRiskSchema,
});

export type PermissionCatalogEntry = z.infer<typeof PermissionCatalogEntrySchema>;
```

---

### 2.2 Role Policy Schema

```typescript
export const RolePolicySchema = z.object({
  roleId: z.string().min(2).max(50), // e.g. 'admin', 'clinic_manager', 'receptionist'
  title: z.string().min(2).max(100),
  description: z.string().max(500),
  isSystem: z.boolean().default(false),
  permissions: z.array(z.string()),
  updatedAt: z.string(),
  updatedBy: z.string(),
});

export type RolePolicy = z.infer<typeof RolePolicySchema>;

export const RolePoliciesRegistrySchema = z.record(z.string(), RolePolicySchema);
export type RolePoliciesRegistry = z.infer<typeof RolePoliciesRegistrySchema>;
```

---

### 2.3 Staff User Role Assignment Schema

```typescript
export const StaffUserAssignmentSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  roleId: z.string(),
  active: z.boolean().default(true),
  customGranted: z.array(z.string()).default([]),
  customRevoked: z.array(z.string()).default([]),
  lastLoginAt: z.string().optional(),
});

export type StaffUserAssignment = z.infer<typeof StaffUserAssignmentSchema>;

export const StaffAssignmentsRegistrySchema = z.record(z.string(), StaffUserAssignmentSchema);
export type StaffAssignmentsRegistry = z.infer<typeof StaffAssignmentsRegistrySchema>;
```

---

### 2.4 Impersonation State Schema

```typescript
export const ImpersonationSessionSchema = z.object({
  isImpersonating: z.literal(true),
  actorId: z.string(),
  actorEmail: z.string().email(),
  actorName: z.string(),
  originalRole: z.literal('admin'),
  assumedRole: z.string(),
  assumedUserId: z.string().optional(),
  assumedUserName: z.string().optional(),
  startedAt: z.number().int(), // Unix timestamp (ms)
  expiresAt: z.number().int(), // Unix timestamp (ms)
});

export type ImpersonationSession = z.infer<typeof ImpersonationSessionSchema>;
```

---

### 2.5 Security Audit Log Entry Schema

```typescript
export const SecurityAuditEventTypeSchema = z.enum([
  'policy_updated',
  'role_assigned',
  'user_override_updated',
  'impersonation_started',
  'impersonation_ended',
  'restricted_action_blocked',
]);

export type SecurityAuditEventType = z.infer<typeof SecurityAuditEventTypeSchema>;

export const SecurityAuditLogEntrySchema = z.object({
  id: z.string().uuid(),
  eventType: SecurityAuditEventTypeSchema,
  actorId: z.string(),
  actorEmail: z.string().email(),
  targetId: z.string().optional(),
  targetType: z.enum(['role', 'user', 'system_setting']).optional(),
  details: z.record(z.string(), z.unknown()),
  ipAddress: z.string().optional(),
  timestamp: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
});

export type SecurityAuditLogEntry = z.infer<typeof SecurityAuditLogEntrySchema>;
```

---

## 3. State Transitions & Lifecycle

### 3.1 Impersonation Session Lifecycle

```mermaid
stateDiagram-v2
    [*] --> AuthenticAdmin: Admin logs in

    AuthenticAdmin --> ImpersonationActive: POST /api/auth/impersonate (Valid Admin, Target Role Selected)
    
    state ImpersonationActive {
        [*] --> EvaluatingEffectivePerms: Calculate assumed role perms
        EvaluatingEffectivePerms --> RenderBanner: Inject sticky top bar
        RenderBanner --> EnforceBlocker: Block security/admin mutations
    }

    ImpersonationActive --> AuthenticAdmin: Click "Exit Impersonation" / POST /api/auth/impersonate/exit
    ImpersonationActive --> AuthenticAdmin: TTL Expired (>30 mins inactivity)
    ImpersonationActive --> AuthenticAdmin: Session Signout
```

### 3.2 Role Policy Update Transition

```mermaid
stateDiagram-v2
    [*] --> ViewingMatrix: Admin views /admin/settings/privileges
    ViewingMatrix --> SubmittingChanges: Admin toggles permissions & submits
    
    state SubmittingChanges {
        [*] --> ZodValidation: Validate payload & ensure SuperAdmin retains admin permissions
        ZodValidation --> ERPNextPersistence: Save to ERPNext Note (JSON)
        ERPNextPersistence --> RedisInvalidation: Evict 'auth:role_policies'
        RedisInvalidation --> NextCacheRevalidate: revalidateTag('permissions')
        NextCacheRevalidate --> AuditLogEntry: Record diff in security log
    }

    SubmittingChanges --> SuccessFeedback: Display toast to admin
    SubmittingChanges --> ErrorAlert: Fail loud on network or validation error
```

---

## 4. Default System Role Definitions

| Role ID | Arabic Title | Description | Default Permissions Sample |
|---|---|---|---|
| `admin` | مدير النظام | الوصول الشامل لجميع أدوات العيادة وإدارة الصلاحيات | All permissions (`*`) — cannot be revoked |
| `clinic_manager` | مدير العيادة | الإشراف الطبي والتشغيلي ومراجعة الإقفالات المالية | All clinical, catalog, financial view/closeout audit, general settings |
| `dietitian` | أخصائي التغذية | الكشف الطبي، الملاحظات الإكلينيكية، الحميات، طلب الفحوصات | `clinical:appointments:*`, `clinical:medical_records:*`, `clinical:queue:call` |
| `receptionist` | موظف الاستقبال | إدارة المواعيد، تسجيل المرضى، إصدار الفواتير وتحصيل المدفوعات | `clinical:appointments:*`, `clinical:queue:*`, `financial:invoices:*`, `financial:payments:collect` |
| `nurse` | تمريض العيادة | فحص العلامات الحيوية، قياسات InBody، تنظيم طابور الانتظار | `clinical:appointments:read`, `clinical:queue:manage`, `clinical:medical_records:write` |
| `accountant` | المحاسب المالي | متابعة الخزينة، تدقيق الإيرادات، إدارة المرتجعات، مستحقات الأطباء | `financial:*`, `catalog:services:read` |
