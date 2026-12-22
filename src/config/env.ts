import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  COMMUNICATION_VAULT_KEY: z
    .string()
    .length(64, 'COMMUNICATION_VAULT_KEY must be exactly 64 hex characters')
    .regex(/^[0-9a-fA-F]+$/, 'COMMUNICATION_VAULT_KEY must be valid hex')
    .optional(),
  COMMUNICATION_VAULT_KEY_PREVIOUS: z
    .string()
    .length(64, 'COMMUNICATION_VAULT_KEY_PREVIOUS must be exactly 64 hex characters')
    .regex(/^[0-9a-fA-F]+$/, 'COMMUNICATION_VAULT_KEY_PREVIOUS must be valid hex')
    .optional(),
  EXTERNAL_SYNC_ENABLED: z.enum(['true', 'false']).default('false'),
  EXTERNAL_SYNC_FAST_PATH_ENABLED: z.enum(['true', 'false']).default('true'),
  MDIDIET_API_BASE_URL: z.string().url().optional(),
  MDIDIET_SYNC_SECRET: z.string().min(32).optional(),
  MDIDIET_DEFAULT_TENANT_ID: z.string().min(1).optional(),
  MDIDIET_SYNC_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30_000).default(8_000),
  MDIDIET_FAST_PATH_TIMEOUT_MS: z.coerce.number().int().min(500).max(10_000).default(2_500),
  AI_ALLOW_PRIVATE_ENDPOINTS: z.enum(['true', 'false']).default('false'),
  GEMINI_API_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
});

export type Env = z.infer<typeof EnvSchema>;
