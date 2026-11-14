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

import { formatTime12h, isArabicLocale } from '@/lib/formatters/time';
import { QUEUE_CONFIG, QUEUE_TIMING_BOUNDS } from '@/config/queue';
import { getClinicNowMinutes, CLINIC_TIMEZONE } from '@/lib/timezone';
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

export interface FormatDelayOptions {
  locale?: string;
  /**
   * Whether to include the delayedBy label ('تأخير' or 'delay').
   * When false (for delay columns/badges with their own header), returns '+1 س 20 د'.
   * Defaults to true.
   */
  includeDelayWord?: boolean;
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

  /** Severity classification for color indicator: normal (<=normalMinutes), moderate (normal..moderate], long (>moderateMinutes) */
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

  /** Doctor delay minutes applied to scheduled slot (>= 0) */
  doctorDelayMinutes: number;

  /** Localized label for doctor initial delay (e.g. '+4 س تأخير' or 'في الموعد تماماً') */
  doctorDelayLabel: string;

  /** Calculated updated time slot based on actual progress during the day (e.g. '12:15 م') */
  calculated_expected_actual_slot_time: string;

  /** Raw calculated expected slot 'HH:mm' */
  calculated_expected_actual_slot_time_raw: string;

  /** Delay added by preceding appointments beyond doctor initial delay */
  queueCongestionDelayMinutes: number;

  /** Current calculated delay relative to schedule in minutes (>= 0) */
  delayMinutes: number;

  /** Delay classification category */
  delayStatus: DelayStatus;

  /** Localized Arabic label for the delay (e.g., 'في الموعد تماماً' or '+15 د تأخير' / '+1 س 20 د تأخير') */
  delayLabel: string;

  /**
   * Localized delay amount without repeating the word 'تأخير' (e.g., '+15 د' or '+1 س 20 د').
   * Used in delay columns and badges whose header already states 'التأخير'.
   */
  delayColumnValue: string;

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

  /** Raw examination room entry timestamp ('YYYY-MM-DD HH:mm:ss') */
  rawExaminationStartTime?: string;

  /** Localized exam room entry time (e.g. '9:00 م'), derived strictly from examinationStartTime */
  examinationStartTimeFormatted?: string;

  /** True when status === 'In Examination' without a valid examinationStartTime */
  missingExamStartWarning?: boolean;
}

export interface QueueTimingComputationInput {
  appointment: {
    id: string;
    appointmentTime: string;
    checkInTimestamp?: string | null;
    examinationStartTime?: string | null;
    examinationEndTime?: string | null;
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
const STRICT_TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

/**
 * Strictly parses 'H:mm', 'HH:mm', or 'HH:mm:ss' into minutes from midnight (0-1439).
 * Returns null for empty or invalid/out-of-range time strings.
 */
export function parseTimeStringToMinutesStrict(timeStr: string): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = STRICT_TIME_PATTERN.exec(timeStr.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] !== undefined ? Number(match[3]) : 0;

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

/**
 * Converts 'HH:mm' or 'HH:mm:ss' time string to total minutes from midnight (0-1439).
 * Preserves 0 for empty string legacy callers, and throws loudly on malformed non-empty strings.
 */
export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const parsed = parseTimeStringToMinutesStrict(timeStr);
  if (parsed === null) {
    throw new Error(`[QueueTiming] Invalid time string: "${timeStr}"`);
  }
  return parsed;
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
 * Parses timestamp string (e.g. '2026-11-04 10:20:00', ISO UTC '2026-11-04T08:20:00Z', or bare 'HH:mm')
 * into minutes from midnight (0–1439) in the clinic local timezone (Africa/Cairo).
 */
export function timestampToMinutes(
  timestampStr?: string | null,
  timeZone: string = CLINIC_TIMEZONE
): number | null {
  if (!timestampStr) return null;
  const trimmed = timestampStr.trim();
  if (!trimmed) return null;

  // 1. If timestamp has timezone indicator (Z or +/- offset), parse anchored to clinic local timezone
  if (trimmed.includes('T') && (trimmed.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(trimmed))) {
    const d = new Date(trimmed);
    if (!Number.isNaN(d.getTime())) {
      return getClinicNowMinutes(d, timeZone);
    }
  }

  // 2. If timestamp is MariaDB datetime (e.g. '2026-11-04 10:20:00'), it's already in clinic local time
  const timePart = trimmed.includes(' ')
    ? trimmed.split(' ')[1]
    : trimmed.includes('T')
    ? trimmed.split('T')[1]
    : trimmed;

  return parseTimeStringToMinutesStrict(timePart);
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
 * Formats a duration in minutes into a localized hours and minutes representation.
 */
export function formatHoursAndMinutes(
  minutes: number,
  options?: { locale?: string }
): string {
  const isAr = isArabicLocale(options?.locale ?? 'ar');
  const safeMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;

  const hourUnit = isAr ? QUEUE_CONFIG.labels.hourAbbr : 'h';
  const minuteUnit = isAr ? QUEUE_CONFIG.labels.minuteAbbr : 'm';

  if (hours > 0 && remainingMinutes > 0) {
    return isAr
      ? `${hours} ${hourUnit} ${remainingMinutes} ${minuteUnit}`
      : `${hours}${hourUnit} ${remainingMinutes}${minuteUnit}`;
  }
  if (hours > 0) {
    return isAr ? `${hours} ${hourUnit}` : `${hours}${hourUnit}`;
  }
  return isAr ? `${remainingMinutes} ${minuteUnit}` : `${remainingMinutes}${minuteUnit}`;
}

/**
 * Formats appointment delay minutes into a localized label.
 *
 * When includeDelayWord is true (default):
 * - 0 min   -> 'في الموعد تماماً' (EN: 'On Time')
 * - 20 min  -> '+20 د تأخير' (EN: '+20m delay')
 * - 60 min  -> '+1 س تأخير' (EN: '+1h delay')
 * - 80 min  -> '+1 س 20 د تأخير' (EN: '+1h 20m delay')
 *
 * When includeDelayWord is false (e.g. for a delay column):
 * - 0 min   -> 'في الموعد تماماً' (EN: 'On Time')
 * - 20 min  -> '+20 د' (EN: '+20m')
 * - 60 min  -> '+1 س' (EN: '+1h')
 * - 80 min  -> '+1 س 20 د' (EN: '+1h 20m')
 */
export function formatDelayLabel(
  delayMinutes: number,
  options?: FormatDelayOptions
): string {
  const isAr = isArabicLocale(options?.locale ?? 'ar');
  if (delayMinutes <= 0) {
    return isAr ? QUEUE_CONFIG.labels.onTime : 'On Time';
  }

  const amountStr = formatHoursAndMinutes(delayMinutes, options);
  if (options?.includeDelayWord === false) {
    return `+${amountStr}`;
  }

  const delayWord = isAr ? QUEUE_CONFIG.labels.delayedBy : 'delay';
  return `+${amountStr} ${delayWord}`;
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
  const examStartMinutes = appointment.examinationStartTime
    ? timestampToMinutes(appointment.examinationStartTime)
    : null;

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
  const doctorDelayLabel = formatDelayLabel(doctorDelay, { locale: 'ar', includeDelayWord: true });

  // 4. calculated_expected_actual_slot_time: Live updated slot based on queue progression
  let actualExpectedMinutes = slotAfterDelayMinutes;
  if (appointment.status === 'In Examination') {
    actualExpectedMinutes = examStartMinutes ?? Math.max(slotAfterDelayMinutes, nowMinutes);
  } else {
    const baseline = previousProjectedFinishMinutes ?? inExamExpectedFinishMinutes ?? nowMinutes;
    actualExpectedMinutes = Math.max(slotAfterDelayMinutes, baseline);
  }

  const calculated_expected_actual_slot_time_raw = minutesToTimeString(actualExpectedMinutes);
  const calculated_expected_actual_slot_time = formatTime12h(calculated_expected_actual_slot_time_raw, {
    locale: 'ar',
    fallback: calculated_expected_actual_slot_time_raw,
  });

  const queueCongestionDelayMinutes = Math.max(0, actualExpectedMinutes - slotAfterDelayMinutes);

  // Aliases for backward compatibility
  const updatedSlot = calculated_expected_actual_slot_time_raw;
  const updatedSlotFormatted = calculated_expected_actual_slot_time;

  const delayMinutes = Math.max(0, actualExpectedMinutes - scheduledMinutes);
  const delayThreshold =
    timingSettings?.delayThresholdMinutes ?? QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes;
  const delayStatus: DelayStatus =
    delayMinutes === 0
      ? 'on_time'
      : delayMinutes <= delayThreshold
      ? 'minor_delay'
      : 'major_delay';

  const delayLabel = formatDelayLabel(delayMinutes, { locale: 'ar', includeDelayWord: true });
  const delayColumnValue = formatDelayLabel(delayMinutes, { locale: 'ar', includeDelayWord: false });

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
  let examinationStartTimeFormatted: string | undefined;
  let missingExamStartWarning = false;
  let consultationElapsedMinutes: number | undefined;
  let consultationElapsedLabel: string | undefined;

  if (appointment.status === 'In Examination') {
    if (examStartMinutes !== null) {
      const examStartStr = minutesToTimeString(examStartMinutes);
      examinationStartTimeFormatted = formatTime12h(examStartStr, {
        locale: 'ar',
        fallback: examStartStr,
      });
      consultationElapsedMinutes = Math.max(0, nowMinutes - examStartMinutes);
      consultationElapsedLabel = `${QUEUE_CONFIG.labels.ongoingConsultation} ${consultationElapsedMinutes} ${QUEUE_CONFIG.labels.minuteSuffix}`;
    } else {
      missingExamStartWarning = true;
    }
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
    doctorDelayMinutes: doctorDelay,
    doctorDelayLabel,
    calculated_expected_actual_slot_time,
    calculated_expected_actual_slot_time_raw,
    queueCongestionDelayMinutes,
    delayMinutes,
    delayStatus,
    delayLabel,
    delayColumnValue,
    updatedSlot,
    updatedSlotFormatted,
    estimatedRemainingWaitMinutes,
    estimatedRemainingLabel,
    rawExaminationStartTime: appointment.examinationStartTime || undefined,
    examinationStartTimeFormatted,
    missingExamStartWarning,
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
    examinationStartTime?: string | null;
    examinationEndTime?: string | null;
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
