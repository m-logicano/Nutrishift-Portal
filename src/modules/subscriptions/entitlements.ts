import type { SubscriptionState, PlanTier, PatientEntitlements } from './types';
import { PLANS } from './plans';

const GRACE_PERIOD_STATES: SubscriptionState[] = ['active', 'past_due', 'trialing'];

/**
 * Pure entitlement calculation function.
 * Evaluates patient feature gates, booking capabilities, and AI token budgets.
 * Completely deterministic and isolated from external networks or gateways.
 */
export function computeEntitlements(
  state: SubscriptionState | 'none',
  tier: PlanTier | 'free',
  kind: 'customer' | 'patient' | 'staff' = 'patient',
  expiresAt?: string | null
): PatientEntitlements {
  let isExpired = state === 'expired';
  if (!isExpired && expiresAt) {
    const expiryTime = new Date(expiresAt).getTime();
    if (!Number.isNaN(expiryTime) && expiryTime < Date.now()) {
      isExpired = true;
    }
  }

  const effectiveState = isExpired ? 'expired' : state;
  const effectiveTier = isExpired ? 'free' : tier;
  const isHealthySubscription = !isExpired && GRACE_PERIOD_STATES.includes(effectiveState as SubscriptionState);
  const plan = effectiveTier !== 'free' ? PLANS[effectiveTier as PlanTier] : null;

  const defaultLimits = {
    aiTokensPerDay: 0,
    appointmentsPerMonth: 1,
    supportResponseHours: 999,
  };

  const limits = plan?.limits || defaultLimits;

  return {
    canAccessPortal: true, // All registered users can access portal
    canAccessCustomerHub: kind === 'customer',
    canAccessClinicalChart: kind !== 'customer',
    canViewDietPlan: (isHealthySubscription || effectiveTier === 'free') && kind !== 'customer', // Diet plans require clinical profile
    canBookConsultation: isHealthySubscription && effectiveTier !== 'free',
    canUseAiNutritionist: isHealthySubscription && limits.aiTokensPerDay > 0,
    canAccessPremiumContent: isHealthySubscription && effectiveTier !== 'free',
    maxAiTokensPerDay: isHealthySubscription ? limits.aiTokensPerDay : 0,
    maxAppointmentsPerMonth: isHealthySubscription ? limits.appointmentsPerMonth : 0,
    supportResponseHours: limits.supportResponseHours,
    currentTier: effectiveTier,
    subscriptionState: effectiveState,
  };
}
