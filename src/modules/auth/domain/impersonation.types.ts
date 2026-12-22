/**
 * Impersonation Domain Types & Schemas
 * Location: src/modules/auth/domain/impersonation.types.ts
 */

import { z } from 'zod';
import { STAFF_ROLE_IDS } from '@/config/permissions';

export const IMPERSONATION_COOKIE_NAME = '__nutrishift_impersonate';
export const IMPERSONATION_TTL_SECONDS = 1800; // 30 minutes

const StaffRoleEnumSchema = z.enum(STAFF_ROLE_IDS);

export const ImpersonationSessionSchema = z.object({
  token: z.string().min(16),
  isImpersonating: z.literal(true),
  actorId: z.string().min(1),
  actorEmail: z.string().email(),
  actorName: z.string().min(1),
  originalRole: z.string().min(2),
  assumedRole: StaffRoleEnumSchema,
  assumedUserId: z.string().optional(),
  assumedUserName: z.string().optional(),
  startedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
});

export type ImpersonationSession = z.infer<typeof ImpersonationSessionSchema>;

export const StartImpersonationSchema = z.object({
  targetRole: StaffRoleEnumSchema,
  targetUserId: z.string().optional(),
  targetUserName: z.string().optional(),
});

export type StartImpersonationInput = z.infer<typeof StartImpersonationSchema>;
