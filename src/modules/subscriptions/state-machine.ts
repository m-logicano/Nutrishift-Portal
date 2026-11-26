import type { SubscriptionState } from './types';

/**
 * Valid state transitions for the patient subscription lifecycle.
 */
const VALID_TRANSITIONS: Record<SubscriptionState, SubscriptionState[]> = {
  trialing: ['active', 'canceled', 'unpaid'],
  active: ['past_due', 'canceled', 'paused'],
  past_due: ['active', 'canceled', 'unpaid'],
  paused: ['active', 'canceled'],
  canceled: ['active'], // Re-subscription
  unpaid: ['active', 'canceled'],
  expired: ['active'],
};

/**
 * Validates whether a state change is permissible.
 */
export function canTransition(from: SubscriptionState, to: SubscriptionState): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Returns grace period duration in days for dunning or trial periods.
 */
export function getGracePeriodDays(state: SubscriptionState): number {
  if (state === 'past_due') return 3; // 3-day dunning grace period before revoking perks
  if (state === 'trialing') return 14; // 14-day trial period
  return 0;
}
