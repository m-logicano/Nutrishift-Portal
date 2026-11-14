/**
 * Referral SLA Evaluator
 * Location: src/modules/referrals/domain/sla-evaluator.ts
 * Pure domain functions for calculating deadlines and escalation status.
 */

import { REFERRAL_SLA_CONFIG } from '@/config/referrals';
import { UrgencyLevel, ReferralStatus } from './referral-enums';
import type { SlaTracking } from './referral.types';

export function calculateSlaDeadlines(urgency: UrgencyLevel, orderedAt: Date = new Date()): SlaTracking {
  const config = REFERRAL_SLA_CONFIG[urgency];
  const responseDeadlineMs = orderedAt.getTime() + config.targetResponseMinutes * 60 * 1000;
  const appointmentDeadlineMs = orderedAt.getTime() + config.targetAppointmentHours * 60 * 60 * 1000;

  return {
    orderedAt: orderedAt.toISOString(),
    targetResponseDeadline: new Date(responseDeadlineMs).toISOString(),
    targetAppointmentDeadline: new Date(appointmentDeadlineMs).toISOString(),
    isEscalated: false,
  };
}

export function isSlaBreached(sla: SlaTracking, currentStatus: ReferralStatus, now: Date = new Date()): boolean {
  if (currentStatus === ReferralStatus.CLOSED_LOOP || currentStatus === ReferralStatus.CANCELLED) {
    return false;
  }

  const responseDeadline = new Date(sla.targetResponseDeadline);

  // If still pending after response deadline, it is breached
  if (currentStatus === ReferralStatus.PENDING && now > responseDeadline) {
    return true;
  }

  const apptDeadline = new Date(sla.targetAppointmentDeadline);
  // If not scheduled/attended after appointment deadline, it is breached
  if (
    (currentStatus === ReferralStatus.ACCEPTED || currentStatus === ReferralStatus.SCHEDULED) &&
    now > apptDeadline
  ) {
    return true;
  }

  return false;
}

export function getRemainingTimeFormatted(deadlineIso: string, now: Date = new Date()): {
  isOverdue: boolean;
  minutes: number;
  formatted: string;
} {
  const deadline = new Date(deadlineIso);
  const diffMs = deadline.getTime() - now.getTime();
  const isOverdue = diffMs < 0;
  const absDiffMinutes = Math.floor(Math.abs(diffMs) / (60 * 1000));

  if (absDiffMinutes < 60) {
    return {
      isOverdue,
      minutes: absDiffMinutes,
      formatted: `${absDiffMinutes} دقيقة`,
    };
  }

  const hours = Math.floor(absDiffMinutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return {
      isOverdue,
      minutes: absDiffMinutes,
      formatted: `${days} يوم`,
    };
  }

  return {
    isOverdue,
    minutes: absDiffMinutes,
    formatted: `${hours} ساعة`,
  };
}
