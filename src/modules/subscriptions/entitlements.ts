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
  kind: 'customer' | 'patient' | 'staff' = 'patient'
): PatientEntitlements {
  const isHealthySubscription = GRACE_PERIOD_STATES.includes(state as SubscriptionState);
  const plan = tier !== 'free' ? PLANS[tier as PlanTier] : null;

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
    canViewDietPlan: (isHealthySubscription || tier === 'free') && kind !== 'customer', // Diet plans require clinical profile
    canBookConsultation: isHealthySubscription && tier !== 'free',
    canUseAiNutritionist: isHealthySubscription && limits.aiTokensPerDay > 0,
    canAccessPremiumContent: isHealthySubscription && tier !== 'free',
    maxAiTokensPerDay: isHealthySubscription ? limits.aiTokensPerDay : 0,
    maxAppointmentsPerMonth: isHealthySubscription ? limits.appointmentsPerMonth : 0,
    supportResponseHours: limits.supportResponseHours,
    currentTier: tier,
    subscriptionState: state,
  };
}
