import 'server-only';
import { checkRateLimit } from '@/lib/redis/rate-limit';
import { computeEntitlements } from '@/modules/subscriptions/entitlements';
import type { PlanTier, SubscriptionState } from '@/modules/subscriptions/types';
import type { QuotaCheckResult } from './types';

/**
 * Checks and atomically consumes daily AI token budget for a patient in Redis.
 */
export async function checkAiQuota(
  patientId: string,
  tier: PlanTier | 'free',
  state: SubscriptionState | 'none',
  estimatedTokens: number = 500
): Promise<QuotaCheckResult> {
  const entitlements = computeEntitlements(state, tier);

  if (!entitlements.canUseAiNutritionist || entitlements.maxAiTokensPerDay <= 0) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: new Date(Date.now() + 86400000),
    };
  }

  // Daily sliding limit: 86400 seconds
  const result = await checkRateLimit(
    `ai-tokens:${patientId}:daily`,
    entitlements.maxAiTokensPerDay,
    86400,
    estimatedTokens
  );

  return {
    allowed: result.allowed,
    remaining: result.remaining,
    resetAt: new Date(Date.now() + result.resetInSeconds * 1000),
  };
}
