export type SubscriptionState =
  | 'trialing'
  | 'active'
  | 'past_due' // Grace period: 3 days for dunning
  | 'paused'
  | 'canceled'
  | 'unpaid'
  | 'expired';

export type PlanTier = 'starter' | 'vip' | 'intensive' | 'elite';

export interface PlanDefinition {
  id: PlanTier;
  nameAr: string;
  nameEn: string;
  subAr: string;
  priceEGP: number;
  priceUSD: number;
  stripePriceId: string; // From Stripe dashboard
  features: string[];
  popular?: boolean;
  badge?: string;
  limits: {
    aiTokensPerDay: number;
    appointmentsPerMonth: number;
    supportResponseHours: number;
  };
}

export interface PatientEntitlements {
  canAccessPortal: boolean;
  canAccessCustomerHub: boolean;
  canAccessClinicalChart: boolean;
  canViewDietPlan: boolean;
  canBookConsultation: boolean;
  canUseAiNutritionist: boolean;
  canAccessPremiumContent: boolean;
  maxAiTokensPerDay: number;
  maxAppointmentsPerMonth: number;
  supportResponseHours: number;
  currentTier: PlanTier | 'free';
  subscriptionState: SubscriptionState | 'none';
}
