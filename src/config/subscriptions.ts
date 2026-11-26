import type { PlanTier } from '@/modules/subscriptions/domain/subscription.types';

export type PaidPlanTier = Exclude<PlanTier, 'free'>;
export type SubscriptionDurationMonths = 1 | 3 | 6 | 12;

export const ERPNEXT_SUBSCRIPTION_PLAN_PREFIX_BY_TIER: Record<PaidPlanTier, string> = {
  starter: 'SRV-NUTRI-PLAN-BASIC',
  vip: 'SRV-NUTRI-PLAN-COMP',
  intensive: 'SRV-NUTRI-PLAN-INT',
  elite: 'SRV-NUTRI-PLAN-VIP',
} as const;

export const ERPNEXT_STRIPE_PLAN_TO_TIER: Record<string, PaidPlanTier> = {
  // Basic / Starter (prod_VGuLgXBRxzwktA)
  price_1UGl0TL7SYUgky9o06t69p2v: 'starter',
  price_1UGMX1L7SYUgky9oXyihHqak: 'starter',
  price_1UGMX1L7SYUgky9oqKnuQyPQ: 'starter',
  price_1UGMX2L7SYUgky9owzBZPkoj: 'starter',
  // Comprehensive / VIP (prod_VGuLgsySQx2YWO)
  price_1UGl0UL7SYUgky9o7Stge2xB: 'vip',
  price_1UGMX2L7SYUgky9oQY7eQEaZ: 'vip',
  price_1UGMX2L7SYUgky9op11OipdY: 'vip',
  price_1UGMX3L7SYUgky9oQBjW2xKk: 'vip',
  // Intensive (prod_VGuLKzWMT9TVVE)
  price_1UGl0VL7SYUgky9ohkSF9MAH: 'intensive',
  price_1UGMX3L7SYUgky9odPMjkWWI: 'intensive',
  price_1UGMX4L7SYUgky9od5DB8NMY: 'intensive',
  price_1UGMX4L7SYUgky9oVFFFldtY: 'intensive',
  // VIP Elite (prod_VGuLP2wWqCwfU4)
  price_1UGl0XL7SYUgky9ocZyFNklR: 'elite',
  price_1UGMX4L7SYUgky9oMfqTh2h4: 'elite',
  price_1UGMX5L7SYUgky9ovXoP8NmN: 'elite',
  price_1UGMX6L7SYUgky9oh0plqi34: 'elite',
} as const;

export const SUBSCRIPTION_CONFIG = {
  businessWebsiteUrl:
    process.env.NEXT_PUBLIC_BUSINESS_WEBSITE_URL || 'https://nutri-shift.com',
  packagesPath: '/packages',
  warningThresholdDays: 7,
  gracePeriodDays: 3,
  slaResponseHours: {
    elite: 1,
    vip: 2,
    intensive: 4,
    starter: 12,
    free: 24,
  },
  aiTokensPerDay: {
    elite: 500,
    vip: 200,
    intensive: 100,
    starter: 30,
    free: 5,
  },
  monthlyConsultations: {
    elite: 4,
    vip: 2,
    intensive: 1,
    starter: 0,
    free: 0,
  },
  costCenter: 'Online Nutrition Programs - NS',
  incomeAccount: '4110 - Online Subscription Revenues - NS',
  paymentAccount: '1110 - Cash & Bank - NS',
  erpnext: {
    partyType: 'Customer',
    generateInvoiceAt: 'End of the current subscription period',
    submitInvoice: 0,
    cancelAtPeriodEnd: 1,
    activeStatuses: ['Active', 'Trialing', 'Grace Period'] as readonly string[],
    batchQueryLimit: 500,
    revalidateSeconds: 30,
    cacheTag: 'doctype-subscription',
  },
} as const;

/**
 * Resolves the canonical ERPNext `Subscription Plan` name for a paid tier and duration.
 */
export function resolveErpNextSubscriptionPlanName(
  tier: PaidPlanTier,
  durationMonths: SubscriptionDurationMonths
): string {
  return `${ERPNEXT_SUBSCRIPTION_PLAN_PREFIX_BY_TIER[tier]}-${durationMonths}M`;
}

/**
 * Resolves a portal `PlanTier` from an ERPNext `Subscription Plan` name
 * (supports both EGP `SRV-NUTRI-PLAN-*` and Stripe `price_*` plans).
 */
export function resolveTierFromErpNextPlanName(
  planName: string | null | undefined
): PlanTier {
  if (!planName) return 'free';
  const trimmed = planName.trim();
  const stripeMatch = ERPNEXT_STRIPE_PLAN_TO_TIER[trimmed];
  if (stripeMatch) return stripeMatch;

  for (const [tier, prefix] of Object.entries(ERPNEXT_SUBSCRIPTION_PLAN_PREFIX_BY_TIER)) {
    if (trimmed.startsWith(prefix)) {
      return tier as PaidPlanTier;
    }
  }
  return 'free';
}
