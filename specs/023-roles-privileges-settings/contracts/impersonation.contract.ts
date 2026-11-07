/**
 * Contract: Admin Role Impersonation Engine ("View As")
 * Location: specs/023-roles-privileges-settings/contracts/impersonation.contract.ts
 */

import { z } from 'zod';
import type { ImpersonationSession } from '@/modules/auth/domain/impersonation.types';

export const StartImpersonationInputSchema = z.object({
  targetRole: z.string().min(2),
  targetUserId: z.string().optional(),
});

export type StartImpersonationInput = z.infer<typeof StartImpersonationInputSchema>;

export interface ImpersonationActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Service contract for initiating, verifying, and exiting impersonation sessions.
 */
export interface IImpersonationService {
  /**
   * Starts an impersonation session for an authenticated administrator.
   * - Verifies authentic user is 'admin'.
   * - Rejects if an impersonation session is already active (no nesting).
   * - Signs and sets the impersonation cookie/token.
   * - Records an audit log entry.
   */
  startImpersonation(input: StartImpersonationInput): Promise<ImpersonationActionResult>;

  /**
   * Terminates active impersonation and cleanly restores full administrator privileges.
   * - Clears the impersonation cookie.
   * - Records an audit log entry.
   */
  exitImpersonation(): Promise<ImpersonationActionResult>;

  /**
   * Reads and verifies the current impersonation context from session or request cookies.
   * Returns null if user is operating under authentic credentials.
   */
  getActiveImpersonation(): Promise<ImpersonationSession | null>;

  /**
   * Safety guard for destructive or privileged administrative Server Actions.
   * If caller is currently impersonating, throws an immediate error (Fail Loud).
   */
  assertNotImpersonating(actionName: string): Promise<void>;
}
