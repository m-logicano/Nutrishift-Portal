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
});

export type Env = z.infer<typeof EnvSchema>;
