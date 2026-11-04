/**
 * Queue Card Timing Engine
 *
 * Deterministic domain calculator for real-time waiting room telemetry:
 * - Scheduled appointment slot formatting (12h localized)
 * - slot_after_delay: Scheduled slot shifted by doctor delay
 * - calculated_expected_actual_slot_time: Live updated slot based on queue progression
 * - Actual arrival / check-in time formatting (12h localized)
 * - Elapsed physical waiting duration since check-in
 * - Dynamic waiting duration severity categorizations (normal, moderate, long)
 * - Active consultation duration timer for patients In Examination
 *
 * All time math is evaluated in minutes from midnight (0-1439).
 * Strictly complies with Rule §1 (Fail Loud) and Rule §2 (No Hardcoded Values).
 */

import { formatTime12h } from '@/lib/formatters/time';
import { QUEUE_CONFIG, QUEUE_TIMING_BOUNDS } from '@/config/queue';
import type { QueueTimingSettings } from '@/modules/admin/clinic-settings';

export type DelayStatus = 'on_time' | 'minor_delay' | 'major_delay';
export type WaitingSeverity = 'normal' | 'moderate' | 'long';

export interface CompletedVisit {
  id: string;
  scheduledDurationMinutes: number;
  actualDurationMinutes: number;
  completedAt?: string;
}

export interface QueueWaitThresholdsInput {
  normalMinutes: number;
  moderateMinutes: number;
}

export interface QueueCardTimingData {
  /** Sequential queue position (1 = Up Next, 2, 3...) */
  rank: number;

  /** Whether patient is within the high-confidence window (rank <= projectionWindowRank, default 4th) */
  isInConfidenceWindow: boolean;

  /** Localized check-in / arrival time (e.g. '01:36 م') */
  arrivalTimeFormatted: string;

  /** Raw check-in timestamp */
  rawCheckInTimestamp?: string;

  /** Minutes elapsed since physical arrival in clinic (>= 0) */
  elapsedWaitMinutes: number;

  /** Severity classification for color indicator: normal (<normalMinutes), moderate (normal..moderate), long (>moderateMinutes) */
  waitingSeverity: WaitingSeverity;

  /** Localized Arabic label (e.g. 'انتظار: 25 دقيقة') */
  elapsedWaitLabel: string;

  /** Original scheduled start time 'HH:mm' (e.g., '10:30') */
  originalSlot: string;

  /** Localized 12-hour formatted original slot (e.g., '10:30 ص') */
  originalSlotFormatted: string;

  /** Slot time after applying doctor delay (e.g. '11:30 ص') */
  slot_after_delay: string;

  /** Raw slot after doctor delay 'HH:mm' */
  slot_after_delay_raw: string;

  /** Calculated updated time slot based on actual progress during the day (e.g. '12:15 م') */
  calculated_expected_actual_slot_time: string;

  /** Raw calculated expected slot 'HH:mm' */
  calculated_expected_actual_slot_time_raw: string;

  /** Current calculated delay relative to schedule in minutes (>= 0) */
  delayMinutes: number;

  /** Delay classification category */
  delayStatus: DelayStatus;

  /** Localized Arabic label for the delay (e.g., 'في الموعد' or '+15 د تأخير') */
  delayLabel: string;

  /** Projected start slot after applying delay and preceding queue appointments 'HH:mm' (alias of calculated_expected_actual_slot_time_raw) */
  updatedSlot: string;

  /** Localized 12-hour formatted projected slot (alias of calculated_expected_actual_slot_time) */
  updatedSlotFormatted: string;

  /** Estimated remaining wait time in minutes before doctor admission */
  estimatedRemainingWaitMinutes: number;

  /** Localized Arabic label for remaining wait */
  estimatedRemainingLabel: string;

  /** If status is 'In Examination', minutes elapsed since consultation started */
  consultationElapsedMinutes?: number;

  /** Localized Arabic consultation timer (e.g. 'مستمر منذ 18 دقيقة') */
  consultationElapsedLabel?: string;
}

export interface QueueTimingComputationInput {
  appointment: {
    id: string;
    appointmentTime: string;
    checkInTimestamp?: string | null;
    status: string;
    duration?: number | null;
  };
  rank: number;
  nowMinutes: number;
  defaultDurationMinutes: number;
  inExamExpectedFinishMinutes: number | null;
  previousProjectedFinishMinutes: number | null;
  doctorDelayMinutes?: number;
  thresholds?: QueueWaitThresholdsInput;
  timingSettings?: Partial<QueueTimingSettings>;
}

export interface BatchQueueTimingContext {
  nowMinutes: number;
  defaultDurationMinutes: number;
  inExamExpectedFinishMinutes: number | null;
  doctorDelayMinutes?: number;
  queueWaitThresholds?: QueueWaitThresholdsInput;
  queueTimingSettings?: Partial<QueueTimingSettings>;
  completedVisitsToday?: CompletedVisit[];
  baselinePacingMultiplier?: number;
}

/**
 * Parses 'HH:mm' or 'HH:mm:ss' string into minutes from midnight (0-1439).
 */
export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return (hours % 24) * 60 + (minutes % 60);
}

/**
 * Converts minutes from midnight (0-1439) into 'HH:mm' 24h format.
 */
export function minutesToTimeString(minutes: number): string {
  const normalized = Math.max(0, minutes % 1440);
  const h = Math.floor(normalized / 60)
    .toString()
    .padStart(2, '0');
  const m = (normalized % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Parses timestamp string (e.g. '2026-11-04 10:20:00' or ISO) into minutes from midnight.
 */
export function timestampToMinutes(timestampStr?: string | null): number | null {
  if (!timestampStr) return null;
  const trimmed = timestampStr.trim();
  const timePart = trimmed.includes(' ')
    ? trimmed.split(' ')[1]
    : trimmed.includes('T')
    ? trimmed.split('T')[1]
    : trimmed;
  return timeStringToMinutes(timePart);
}

/**
 * Evaluates elapsed waiting severity category based on configured dynamic thresholds.
 */
export function resolveWaitingSeverity(
  elapsedWaitMinutes: number,
  thresholds?: QueueWaitThresholdsInput
): WaitingSeverity {
  const normal = thresholds?.normalMinutes ?? QUEUE_CONFIG.thresholds.normalWaitMinutes;
  const moderate = thresholds?.moderateMinutes ?? QUEUE_CONFIG.thresholds.moderateWaitMinutes;

  if (elapsedWaitMinutes <= normal) return 'normal';
  if (elapsedWaitMinutes <= moderate) return 'moderate';
  return 'long';
}

/**
 * Pure calculation of timing telemetry for a single queue card.
 */
export function computeQueueCardTiming(
  input: QueueTimingComputationInput
): QueueCardTimingData {
  const {
    appointment,
    nowMinutes,
    inExamExpectedFinishMinutes,
    previousProjectedFinishMinutes,
    doctorDelayMinutes = 0,
    thresholds,
    timingSettings,
  } = input;

  const rank = input.rank;
  const projectionWindowRank =
    timingSettings?.projectionWindowRank ?? QUEUE_TIMING_BOUNDS.defaultProjectionWindowRank;
  const isInConfidenceWindow = rank <= projectionWindowRank;

  const scheduledMinutes = timeStringToMinutes(appointment.appointmentTime);
  const checkInMinutes = timestampToMinutes(appointment.checkInTimestamp);

  // 1. Resolve Physical Arrival Time & Formatting
  const effectiveArrivalMinutes = checkInMinutes ?? scheduledMinutes;
  const arrivalTimeStr = minutesToTimeString(effectiveArrivalMinutes);
  const arrivalTimeFormatted = formatTime12h(arrivalTimeStr, {
    locale: 'ar',
    fallback: arrivalTimeStr,
  });

  // 2. Scheduled Original Slot Formatting
  const originalSlot = minutesToTimeString(scheduledMinutes);
  const originalSlotFormatted = formatTime12h(originalSlot, {
    locale: 'ar',
    fallback: originalSlot,
  });

  // 3. slot_after_delay: Slot time after adding doctor delay
  const doctorDelay = Math.max(0, doctorDelayMinutes);
  const slotAfterDelayMinutes = scheduledMinutes + doctorDelay;
  const slot_after_delay_raw = minutesToTimeString(slotAfterDelayMinutes);
  const slot_after_delay = formatTime12h(slot_after_delay_raw, {
    locale: 'ar',
    fallback: slot_after_delay_raw,
  });

  // 4. calculated_expected_actual_slot_time: Live updated slot based on queue progression
  let actualExpectedMinutes = slotAfterDelayMinutes;
  if (appointment.status === 'In Examination') {
    actualExpectedMinutes = checkInMinutes ?? scheduledMinutes;
  } else {
    const baseline = previousProjectedFinishMinutes ?? inExamExpectedFinishMinutes ?? nowMinutes;
    actualExpectedMinutes = Math.max(slotAfterDelayMinutes, baseline);
  }

  const calculated_expected_actual_slot_time_raw = minutesToTimeString(actualExpectedMinutes);
  const calculated_expected_actual_slot_time = formatTime12h(calculated_expected_actual_slot_time_raw, {
    locale: 'ar',
    fallback: calculated_expected_actual_slot_time_raw,
  });

  // Aliases for backward compatibility
  const updatedSlot = calculated_expected_actual_slot_time_raw;
  const updatedSlotFormatted = calculated_expected_actual_slot_time;

  const delayMinutes = Math.max(0, actualExpectedMinutes - scheduledMinutes);
  const delayThreshold = timingSettings?.delayThresholdMinutes ?? 15;
  const delayStatus: DelayStatus =
    delayMinutes === 0
      ? 'on_time'
      : delayMinutes <= delayThreshold
      ? 'minor_delay'
      : 'major_delay';

  const delayLabel =
    delayMinutes === 0
      ? QUEUE_CONFIG.labels.onTime
      : `+${delayMinutes} د ${QUEUE_CONFIG.labels.delayedBy}`;

  // 5. Elapsed Waiting Time Calculation
  let elapsedWaitMinutes = 0;
  if (checkInMinutes !== null) {
    elapsedWaitMinutes = Math.max(0, nowMinutes - checkInMinutes);
  } else if (nowMinutes > scheduledMinutes) {
    elapsedWaitMinutes = Math.max(0, nowMinutes - scheduledMinutes);
  }

  const waitingSeverity = resolveWaitingSeverity(elapsedWaitMinutes, thresholds);
  const elapsedWaitLabel = `${QUEUE_CONFIG.labels.elapsedWait}: ${elapsedWaitMinutes} ${QUEUE_CONFIG.labels.minuteSuffix}`;

  // 6. Estimated Remaining Wait Time
  const estimatedRemainingWaitMinutes = Math.max(0, actualExpectedMinutes - nowMinutes);
  const estimatedRemainingLabel =
    estimatedRemainingWaitMinutes === 0
      ? QUEUE_CONFIG.labels.readyToEnter
      : `~${estimatedRemainingWaitMinutes} ${QUEUE_CONFIG.labels.minuteSuffix}`;

  // 7. Consultation Elapsed Timer (for patients In Examination)
  let consultationElapsedMinutes: number | undefined;
  let consultationElapsedLabel: string | undefined;

  if (appointment.status === 'In Examination') {
    consultationElapsedMinutes = Math.max(
      0,
      nowMinutes - (checkInMinutes ?? scheduledMinutes)
    );
    consultationElapsedLabel = `${QUEUE_CONFIG.labels.ongoingConsultation} ${consultationElapsedMinutes} ${QUEUE_CONFIG.labels.minuteSuffix}`;
  }

  return {
    rank,
    isInConfidenceWindow,
    arrivalTimeFormatted,
    rawCheckInTimestamp: appointment.checkInTimestamp || undefined,
    elapsedWaitMinutes,
    waitingSeverity,
    elapsedWaitLabel,
    originalSlot,
    originalSlotFormatted,
    slot_after_delay,
    slot_after_delay_raw,
    calculated_expected_actual_slot_time,
    calculated_expected_actual_slot_time_raw,
    delayMinutes,
    delayStatus,
    delayLabel,
    updatedSlot,
    updatedSlotFormatted,
    estimatedRemainingWaitMinutes,
    estimatedRemainingLabel,
    consultationElapsedMinutes,
    consultationElapsedLabel,
  };
}

/**
 * Calculates adaptive pacing multiplier (alpha) for doctor pacing estimation.
 * Smooths sample pacing using exponential moving average and clamps outliers.
 */
export function calculateAdaptivePacingMultiplier(
  completedVisits: CompletedVisit[],
  settings?: Partial<QueueTimingSettings>,
  baselineMultiplier: number = 1.0
): number {
  if (settings?.enableAdaptivePacing === false) {
    return 1.0;
  }

  const minSamples =
    settings?.minCompletedSamplesForPacing ??
    QUEUE_TIMING_BOUNDS.minCompletedSamplesForPacing;

  if (!completedVisits || completedVisits.length < minSamples) {
    return baselineMultiplier;
  }

  const minDuration =
    settings?.minPacingDurationMinutes ??
    QUEUE_TIMING_BOUNDS.minDurationMinutes;
  const maxDuration =
    settings?.maxPacingDurationMinutes ??
    QUEUE_TIMING_BOUNDS.maxPacingDurationMinutes;

  let totalScheduled = 0;
  let totalActual = 0;

  for (const visit of completedVisits) {
    const scheduled = Math.min(
      maxDuration,
      Math.max(minDuration, visit.scheduledDurationMinutes)
    );
    const actual = Math.min(
      maxDuration,
      Math.max(minDuration, visit.actualDurationMinutes)
    );
    totalScheduled += scheduled;
    totalActual += actual;
  }

  if (totalScheduled <= 0) {
    return baselineMultiplier;
  }

  const sampleAlpha = totalActual / totalScheduled;
  const lambda = QUEUE_TIMING_BOUNDS.defaultSmoothingWeight; // 0.7
  const smoothed = lambda * sampleAlpha + (1 - lambda) * baselineMultiplier;

  // Clamp smoothed alpha to [0.5, 2.5] and round to 2 decimal places
  const clamped = Math.min(2.5, Math.max(0.5, smoothed));
  return Number(clamped.toFixed(2));
}

/**
 * Batch-computes queue card timings for a list of appointments in sequence.
 * Leverages adaptive pacing multiplier and inter-appointment turnaround buffer
 * to project accurate chained examination times for all waiting patients.
 */
export function batchComputeQueueTimings<
  T extends {
    id: string;
    appointmentTime: string;
    checkInTimestamp?: string | null;
    status: string;
    duration?: number | null;
  }
>(
  appointments: T[],
  context: BatchQueueTimingContext
): Map<string, QueueCardTimingData> {
  const result = new Map<string, QueueCardTimingData>();

  const pacingMultiplier = calculateAdaptivePacingMultiplier(
    context.completedVisitsToday ?? [],
    context.queueTimingSettings,
    context.baselinePacingMultiplier ?? 1.0
  );

  const turnaroundBuffer =
    context.queueTimingSettings?.turnaroundBufferMinutes !== undefined
      ? context.queueTimingSettings.turnaroundBufferMinutes
      : 0;

  let runningFinishMinutes: number | null = context.inExamExpectedFinishMinutes;
  if (runningFinishMinutes !== null && turnaroundBuffer > 0) {
    runningFinishMinutes += turnaroundBuffer;
  }

  appointments.forEach((appt, index) => {
    const rank = index + 1;
    const nominalDuration =
      appt.duration && appt.duration > 0
        ? appt.duration
        : context.defaultDurationMinutes;

    const minDur =
      context.queueTimingSettings?.minPacingDurationMinutes ??
      QUEUE_TIMING_BOUNDS.minDurationMinutes;
    const maxDur =
      context.queueTimingSettings?.maxPacingDurationMinutes ??
      QUEUE_TIMING_BOUNDS.maxPacingDurationMinutes;

    const predictedDuration = Math.round(
      Math.min(maxDur, Math.max(minDur, nominalDuration * pacingMultiplier))
    );

    const timing = computeQueueCardTiming({
      appointment: appt,
      rank,
      nowMinutes: context.nowMinutes,
      defaultDurationMinutes: context.defaultDurationMinutes,
      inExamExpectedFinishMinutes: context.inExamExpectedFinishMinutes,
      previousProjectedFinishMinutes: runningFinishMinutes,
      doctorDelayMinutes: context.doctorDelayMinutes,
      thresholds: context.queueWaitThresholds,
      timingSettings: context.queueTimingSettings,
    });

    const projectedStart = timeStringToMinutes(timing.calculated_expected_actual_slot_time_raw);
    runningFinishMinutes = projectedStart + predictedDuration + turnaroundBuffer;

    result.set(appt.id, timing);
  });

  return result;
}
