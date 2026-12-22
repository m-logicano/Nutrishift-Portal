import { z } from 'zod';
import {
  AI_ACCOUNT_OWNERSHIP_SCOPES,
  AI_HEALTH_STATUSES,
  type AIHealthStatus,
  type AIOwnershipScope,
} from '@/config/ai';

export const AIOwnershipScopeSchema = z.enum(AI_ACCOUNT_OWNERSHIP_SCOPES);
export const AIHealthStatusSchema = z.enum(AI_HEALTH_STATUSES);

const AccountScopeFieldsSchema = z.object({
  providerId: z.string().trim().min(1).max(64),
  accountName: z.string().trim().min(1).max(140),
  ownershipScope: AIOwnershipScopeSchema,
  ownerTenantId: z.string().trim().min(1).max(64).nullable().optional(),
  branchId: z.string().trim().min(1).max(64).nullable().optional(),
  ownerUserId: z.string().trim().min(1).max(64).nullable().optional(),
  credentials: z.record(z.string(), z.unknown()),
  modelConfigOverrides: z.record(z.string(), z.unknown()).nullable().optional(),
  defaultModel: z.string().trim().min(1).max(140).nullable().optional(),
  allowedModels: z.array(z.string().trim().min(1).max(140)).nullable().optional(),
  priority: z.number().int().min(1).max(10_000).default(100),
  dailyRequestLimit: z.number().int().positive().nullable().optional(),
  dailyTokenLimit: z.number().int().positive().nullable().optional(),
  monthlyTokenLimit: z.number().int().positive().nullable().optional(),
  isEnabled: z.boolean().default(true),
});

function validateOwnershipScopeRefinement(
  val: z.infer<typeof AccountScopeFieldsSchema>,
  ctx: z.RefinementCtx
): void {
  if (val.ownershipScope === 'tenant') {
    if (!val.ownerTenantId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ownerTenantId'],
        message: 'ownerTenantId is required for tenant accounts',
      });
    }
    if (val.ownerUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ownerUserId'],
        message: 'ownerUserId must be empty for tenant accounts',
      });
    }
    return;
  }

  if (val.ownershipScope === 'user_byok') {
    if (!val.ownerTenantId || !val.ownerUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ownerUserId'],
        message: 'Both ownerTenantId and ownerUserId are required for user_byok accounts',
      });
    }
    return;
  }

  if (val.ownerTenantId || val.branchId || val.ownerUserId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ownershipScope'],
      message: `${val.ownershipScope} accounts must have null ownerTenantId, branchId, and ownerUserId`,
    });
  }
}

export const SaveAIAccountInputSchema = AccountScopeFieldsSchema.superRefine(
  validateOwnershipScopeRefinement
);
export type SaveAIAccountInput = z.infer<typeof SaveAIAccountInputSchema>;

export const UpdateAIAccountInputSchema = z.object({
  accountId: z.string().trim().min(1).max(64),
  accountName: z.string().trim().min(1).max(140),
  branchId: z.string().trim().min(1).max(64).nullable().optional(),
  credentialsPatch: z.record(z.string(), z.unknown()).default({}),
  modelConfigOverrides: z.record(z.string(), z.unknown()).nullable().optional(),
  defaultModel: z.string().trim().min(1).max(140).nullable().optional(),
  allowedModels: z.array(z.string().trim().min(1).max(140)).nullable().optional(),
  priority: z.number().int().min(1).max(10_000).default(100),
  dailyRequestLimit: z.number().int().positive().nullable().optional(),
  dailyTokenLimit: z.number().int().positive().nullable().optional(),
  monthlyTokenLimit: z.number().int().positive().nullable().optional(),
  isEnabled: z.boolean().default(true),
});
export type UpdateAIAccountInput = z.infer<typeof UpdateAIAccountInputSchema>;

export const UpsertTenantAssignmentInputSchema = z.object({
  accountId: z.string().trim().min(1).max(64),
  tenantId: z.string().trim().min(1).max(64),
  priority: z.number().int().min(1).max(10_000).default(100),
  allowedModels: z.array(z.string().trim().min(1).max(140)).nullable().optional(),
  dailyRequestLimit: z.number().int().positive().nullable().optional(),
  dailyTokenLimit: z.number().int().positive().nullable().optional(),
  monthlyTokenLimit: z.number().int().positive().nullable().optional(),
  isEnabled: z.boolean().default(true),
});
export type UpsertTenantAssignmentInput = z.infer<typeof UpsertTenantAssignmentInputSchema>;

export const UpsertUserAccountAccessInputSchema = z.object({
  accountId: z.string().trim().min(1).max(64),
  tenantId: z.string().trim().min(1).max(64),
  userId: z.string().trim().min(1).max(64),
  isEnabled: z.boolean().default(true),
  dailyTokenLimit: z.number().int().positive().nullable().optional(),
  monthlyTokenLimit: z.number().int().positive().nullable().optional(),
});
export type UpsertUserAccountAccessInput = z.infer<typeof UpsertUserAccountAccessInputSchema>;

/**
 * Safe API/UI Account DTO — strictly masked, never exposes encrypted blobs or raw secrets.
 */
export interface AIAccountDTO {
  readonly id: string;
  readonly providerId: string;
  readonly providerKey?: string;
  readonly accountName: string;
  readonly ownershipScope: AIOwnershipScope;
  readonly ownerTenantId: string | null;
  readonly branchId: string | null;
  readonly ownerUserId: string | null;
  readonly credentialHints: Readonly<Record<string, string>>;
  readonly modelConfigOverrides: Readonly<Record<string, unknown>> | null;
  readonly defaultModel: string | null;
  readonly allowedModels: readonly string[] | null;
  readonly priority: number;
  readonly dailyRequestLimit: number | null;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly isEnabled: boolean;
  readonly healthStatus: AIHealthStatus;
  readonly lastHealthCheckAt: string | null;
  readonly lastHealthError: string | null;
  readonly cooldownUntil: string | null;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface AIAccountRecord extends AIAccountDTO {
  readonly credentialsEncrypted: string;
}

export interface AIAccountAssignmentDTO {
  readonly id: string;
  readonly accountId: string;
  readonly tenantId: string;
  readonly priority: number;
  readonly allowedModels: readonly string[] | null;
  readonly dailyRequestLimit: number | null;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly isEnabled: boolean;
  readonly assignedBy: string | null;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface AIUserAccountAccessDTO {
  readonly id: string;
  readonly accountId: string;
  readonly tenantId: string;
  readonly userId: string;
  readonly isEnabled: boolean;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly grantedBy: string | null;
}

export type AIResolutionTier =
  | 'user_byok'
  | 'tenant_branch'
  | 'tenant_dedicated'
  | 'shared_assigned'
  | 'platform_global';

export interface ResolvedAIAccountCandidate {
  readonly account: AIAccountRecord;
  readonly resolvedTier: AIResolutionTier;
  readonly effectiveDailyRequestLimit: number | null;
  readonly effectiveDailyTokenLimit: number | null;
  readonly effectiveMonthlyTokenLimit: number | null;
}
