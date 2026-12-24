import { getClinicToday } from '@/lib/timezone';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTIONS_COPY_EN } from '@/copy/subscriptions.en';
import type {
  PlanTier,
  SubscriptionStatus,
  SubscriptionTelemetry,
} from './subscription.types';

export interface CalculateTelemetryParams {
  tier: PlanTier;
  startDate?: string | null;
  expiresAt?: string | null;
  erpnextStatus?: string | null;
  dailyAiTokensUsed?: number;
  monthlyConsultationsUsed?: number;
  isPendingReview?: boolean;
  referenceDate?: Date | string | null;
}

/**
 * Deterministically evaluates subscription status, remaining days anchored to Cairo,
 * and operational limits for a patient.
 */
export function calculateSubscriptionTelemetry(
  params: CalculateTelemetryParams
): SubscriptionTelemetry {
  const {
    tier = 'free',
    startDate = null,
    expiresAt = null,
    erpnextStatus = null,
    dailyAiTokensUsed = 0,
    monthlyConsultationsUsed = 0,
    isPendingReview = false,
    referenceDate = null,
  } = params;

  const effectiveTier: PlanTier = tier || 'free';

  // Free accounts or paid accounts without an explicit expiry date
  if (effectiveTier === 'free' || !expiresAt) {
    const isActivePaidWithoutExpiry =
      effectiveTier !== 'free' &&
      Boolean(
        erpnextStatus &&
          SUBSCRIPTION_CONFIG.erpnext.activeStatuses.includes(erpnextStatus)
      );
    const status: SubscriptionStatus = isPendingReview
      ? 'pending_review'
      : isActivePaidWithoutExpiry
        ? 'active'
        : 'free';
    return {
      tier: effectiveTier,
      tierNameAr: SUBSCRIPTIONS_COPY_AR.tiers[effectiveTier]?.name || effectiveTier,
      tierNameEn: SUBSCRIPTIONS_COPY_EN.tiers[effectiveTier]?.name || effectiveTier,
      status,
      statusLabelAr: SUBSCRIPTIONS_COPY_AR.statuses[status] || status,
      startDate,
      expiresAt,
      daysRemaining: 0,
      isExpiringSoon: false,
      dailyAiTokensTotal: SUBSCRIPTION_CONFIG.aiTokensPerDay[effectiveTier] ?? 5,
      dailyAiTokensUsed,
      monthlyConsultationsTotal: SUBSCRIPTION_CONFIG.monthlyConsultations[effectiveTier] ?? 0,
      monthlyConsultationsUsed,
      whatsappSlaHours: SUBSCRIPTION_CONFIG.slaResponseHours[effectiveTier] ?? 24,
    };
  }

  // Anchor comparison to Egypt clinic calendar
  const todayStr = getClinicToday(referenceDate);
  const todayTime = new Date(`${todayStr}T00:00:00Z`).getTime();
  
  // Extract YYYY-MM-DD from expiresAt
  const expiryDatePart = expiresAt.includes('T') ? expiresAt.split('T')[0] : expiresAt.slice(0, 10);
  const expiryTime = new Date(`${expiryDatePart}T00:00:00Z`).getTime();

  const diffMs = expiryTime - todayTime;
  const daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));

  let status: SubscriptionStatus;
  let isExpiringSoon = false;

  if (isPendingReview) {
    status = 'pending_review';
  } else if (daysRemaining < 0) {
    status = 'expired';
  } else if (daysRemaining <= SUBSCRIPTION_CONFIG.warningThresholdDays) {
    status = 'expiring_soon';
    isExpiringSoon = true;
  } else {
    status = 'active';
  }

  return {
    tier: effectiveTier,
    tierNameAr: SUBSCRIPTIONS_COPY_AR.tiers[effectiveTier]?.name || effectiveTier,
    tierNameEn: SUBSCRIPTIONS_COPY_EN.tiers[effectiveTier]?.name || effectiveTier,
    status,
    statusLabelAr: SUBSCRIPTIONS_COPY_AR.statuses[status] || status,
    startDate,
    expiresAt,
    daysRemaining,
    isExpiringSoon,
    dailyAiTokensTotal: SUBSCRIPTION_CONFIG.aiTokensPerDay[effectiveTier] ?? 5,
    dailyAiTokensUsed,
    monthlyConsultationsTotal: SUBSCRIPTION_CONFIG.monthlyConsultations[effectiveTier] ?? 0,
    monthlyConsultationsUsed,
    whatsappSlaHours: SUBSCRIPTION_CONFIG.slaResponseHours[effectiveTier] ?? 24,
  };
}
