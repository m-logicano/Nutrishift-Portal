import { z } from 'zod';
import { AI_CONFIG, AI_PROFILE_CAPABILITIES, type AIProfileCapability } from '@/config/ai';

export const AIProfileCapabilitySchema = z.enum(AI_PROFILE_CAPABILITIES);

export const AIRoutingProfileRouteInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  routeOrder: z.number().int().positive(),
  providerId: z.string().trim().min(1).max(64),
  accountId: z.string().trim().min(1).max(64).nullable().optional(),
  modelName: z.string().trim().min(1).max(140),
  modelConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  isEnabled: z.boolean().default(true),
});
export type AIRoutingProfileRouteInput = z.infer<typeof AIRoutingProfileRouteInputSchema>;

export const UpsertAIRoutingProfileInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  tenantId: z.string().trim().min(1).max(64).nullable().optional(),
  profileKey: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9_-]{2,80}$/, 'profileKey must contain lowercase letters, numbers, underscores, or hyphens'),
  displayName: z.string().trim().min(1).max(140),
  displayNameAr: z.string().trim().max(140).nullable().optional(),
  capability: AIProfileCapabilitySchema,
  systemPrompt: z.string().max(12_000).nullable().optional(),
  temperature: z.number().min(0).max(2).default(AI_CONFIG.execution.defaultTemperature),
  maxOutputTokens: z.number().int().positive().max(131_072).nullable().optional(),
  timeoutMs: z.number().int().min(1_000).max(180_000).default(AI_CONFIG.execution.defaultTimeoutMs),
  maxRetries: z.number().int().min(0).max(5).default(AI_CONFIG.execution.defaultMaxTransientRetries),
  isActive: z.boolean().default(true),
  routes: z
    .array(AIRoutingProfileRouteInputSchema)
    .min(1)
    .max(AI_CONFIG.security.maxRouteChainLength),
});
export type UpsertAIRoutingProfileInput = z.infer<typeof UpsertAIRoutingProfileInputSchema>;

export interface AIRoutingProfileRouteDTO {
  readonly id: string;
  readonly profileId: string;
  readonly routeOrder: number;
  readonly providerId: string;
  readonly providerKey: string;
  readonly accountId: string | null;
  readonly modelName: string;
  readonly modelConfig: Readonly<Record<string, unknown>> | null;
  readonly isEnabled: boolean;
}

export interface AIRoutingProfileDTO {
  readonly id: string;
  readonly scopeTenantKey: string;
  readonly tenantId: string | null;
  readonly profileKey: string;
  readonly displayName: string;
  readonly displayNameAr: string | null;
  readonly capability: AIProfileCapability;
  readonly systemPrompt: string | null;
  readonly temperature: number;
  readonly maxOutputTokens: number | null;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly isActive: boolean;
  readonly routes: readonly AIRoutingProfileRouteDTO[];
  readonly createdAt?: string;
  readonly updatedAt?: string;
}
