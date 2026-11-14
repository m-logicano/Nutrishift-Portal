/**
 * Shared Queue Timing Display View-Model Helper
 * Enforces identical Waiting vs In-Examination telemetry across Bento, Row, and Split-Ticket card layouts.
 */

import { QUEUE_CONFIG } from '@/config/queue';
import type { QueueCardTimingData } from '@/modules/appointments/domain/queue-card-timing';

export interface QueueCardTimingDisplayModel {
  isInExamination: boolean;
  originalSlotLabel: string;
  originalSlotValue: string;
  arrivalTimeLabel: string;
  arrivalTimeValue: string;
  roomEntryTimeLabel: string | null;
  roomEntryTimeValue: string | null;
  missingExamStartWarning: boolean;
  showPreAdmissionEtas: boolean;
  slotAfterDelayLabel: string;
  slotAfterDelayValue: string | null;
  doctorDelayBadge: string | null;
  isDoctorDelayed: boolean;
  expectedActualSlotLabel: string;
  expectedActualSlotValue: string | null;
  queueDelayBadge: string | null;
  isOverallDelayed: boolean;
  durationHeaderLabel: string;
  durationValueText: string;
  durationCompactText: string;
}

export function buildQueueCardTimingDisplayModel(
  timing: QueueCardTimingData,
  options?: { isInExamination?: boolean; isFirst?: boolean }
): QueueCardTimingDisplayModel {
  const isInExamination = Boolean(options?.isInExamination);
  const isDoctorDelayed = (timing.doctorDelayMinutes ?? 0) > 0;
  const isOverallDelayed = timing.delayMinutes > 0;

  if (isInExamination) {
    const hasExamStart =
      Boolean(timing.examinationStartTimeFormatted) && !timing.missingExamStartWarning;
    const missingExamStartWarning = !hasExamStart;
    const elapsed = timing.consultationElapsedMinutes;
    const durationValueText =
      hasExamStart && elapsed !== undefined
        ? `${elapsed} ${QUEUE_CONFIG.labels.minuteSuffix}`
        : QUEUE_CONFIG.labels.missingExamStartBadge;

    const durationCompactText =
      hasExamStart && elapsed !== undefined
        ? `${QUEUE_CONFIG.labels.statusInExam} (${elapsed} ${QUEUE_CONFIG.labels.minuteAbbr})`
        : QUEUE_CONFIG.labels.missingExamStartBadge;

    return {
      isInExamination: true,
      originalSlotLabel: QUEUE_CONFIG.labels.originalScheduledSlot,
      originalSlotValue: timing.originalSlotFormatted,
      arrivalTimeLabel: QUEUE_CONFIG.labels.arrivalTime,
      arrivalTimeValue: timing.arrivalTimeFormatted,
      roomEntryTimeLabel: QUEUE_CONFIG.labels.roomEntryTime,
      roomEntryTimeValue: hasExamStart
        ? (timing.examinationStartTimeFormatted as string)
        : QUEUE_CONFIG.labels.defaultEmptyDash,
      missingExamStartWarning,
      showPreAdmissionEtas: false,
      slotAfterDelayLabel: QUEUE_CONFIG.labels.slotAfterDelay,
      slotAfterDelayValue: null,
      doctorDelayBadge: null,
      isDoctorDelayed: false,
      expectedActualSlotLabel: QUEUE_CONFIG.labels.expectedActualSlot,
      expectedActualSlotValue: null,
      queueDelayBadge: null,
      isOverallDelayed: false,
      durationHeaderLabel: QUEUE_CONFIG.labels.consultationDuration,
      durationValueText,
      durationCompactText,
    };
  }

  return {
    isInExamination: false,
    originalSlotLabel: QUEUE_CONFIG.labels.originalScheduledSlot,
    originalSlotValue: timing.originalSlotFormatted,
    arrivalTimeLabel: QUEUE_CONFIG.labels.arrivalTime,
    arrivalTimeValue: timing.arrivalTimeFormatted,
    roomEntryTimeLabel: null,
    roomEntryTimeValue: null,
    missingExamStartWarning: false,
    showPreAdmissionEtas: true,
    slotAfterDelayLabel: QUEUE_CONFIG.labels.slotAfterDelay,
    slotAfterDelayValue: timing.slot_after_delay,
    doctorDelayBadge: isDoctorDelayed
      ? timing.doctorDelayLabel ||
        `+${timing.doctorDelayMinutes} ${QUEUE_CONFIG.labels.minuteAbbr}`
      : null,
    isDoctorDelayed,
    expectedActualSlotLabel: QUEUE_CONFIG.labels.expectedActualSlot,
    expectedActualSlotValue: timing.updatedSlotFormatted,
    queueDelayBadge: isOverallDelayed ? timing.delayLabel : null,
    isOverallDelayed,
    durationHeaderLabel: QUEUE_CONFIG.labels.elapsedWait,
    durationValueText: `${timing.elapsedWaitMinutes} ${QUEUE_CONFIG.labels.minuteSuffix}`,
    durationCompactText: options?.isFirst
      ? QUEUE_CONFIG.labels.upNext
      : `${QUEUE_CONFIG.labels.elapsedWait} ${timing.elapsedWaitMinutes} ${QUEUE_CONFIG.labels.minuteAbbr}`,
  };
}
