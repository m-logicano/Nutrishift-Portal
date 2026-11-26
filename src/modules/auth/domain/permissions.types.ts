/**
 * Permissions Domain Types & Schemas
 * Location: src/modules/auth/domain/permissions.types.ts
 */

import { z } from 'zod';
import {
  PERMISSION_KEYS,
  PERMISSION_DOMAINS,
  PERMISSION_RISK_LEVELS,
  type PermissionKey,
} from '@/config/permissions';

export type { PermissionKey };

export const PermissionKeySchema = z.enum(PERMISSION_KEYS);

export const PermissionDomainSchema = z.enum(PERMISSION_DOMAINS);

export const PermissionRiskLevelSchema = z.enum(PERMISSION_RISK_LEVELS);

export const RolePolicySchema = z.object({
  roleId: z.string().min(2).max(50),
  title: z.string().min(2).max(100),
  description: z.string().max(500),
  isSystem: z.boolean().default(false),
  permissions: z.array(PermissionKeySchema),
  knownPermissions: z.array(PermissionKeySchema).optional(),
  updatedAt: z.string(),
  updatedBy: z.string(),
});

export type RolePolicy = z.infer<typeof RolePolicySchema>;

export const RolePoliciesRegistrySchema = z.record(z.string(), RolePolicySchema);
export type RolePoliciesRegistry = z.infer<typeof RolePoliciesRegistrySchema>;

/**
 * Staff user role and granular delta override schema.
 * Stores only delta data; user identity and active status are mastered in ERPNext.
 */
export const StaffOverrideSchema = z.object({
  userId: z.string().min(1),
  roleId: z.string().min(2),
  customGranted: z.array(PermissionKeySchema).default([]),
  customRevoked: z.array(PermissionKeySchema).default([]),
  updatedAt: z.string().optional(),
  updatedBy: z.string().optional(),
});

export type StaffOverride = z.infer<typeof StaffOverrideSchema>;

export const StaffOverridesRegistrySchema = z.record(z.string(), StaffOverrideSchema);
export type StaffOverridesRegistry = z.infer<typeof StaffOverridesRegistrySchema>;

export interface EffectivePermissionContext {
  userId: string;
  roleId: string;
  permissions: PermissionKey[];
  isImpersonating?: boolean;
}
