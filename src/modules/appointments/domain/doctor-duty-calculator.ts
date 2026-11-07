/**
 * Domain Service: Doctor Duty Shift & Telemetry Calculator
 * Path: src/modules/appointments/domain/doctor-duty-calculator.ts
 */

export interface ShiftProgressResult {
  elapsedMinutes: number;
  totalMinutes: number;
  progressPercentage: number;
}

/**
 * Parses a time string (HH:mm 24h or 12h with ص/م) into minutes from midnight (0..1439).
 */
export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr || typeof timeStr !== 'string') {
    throw new Error(`Invalid time string provided: ${timeStr}`);
  }

  const trimmed = timeStr.trim();
  const isPM = trimmed.includes('م') || trimmed.toLowerCase().includes('pm');
  const isAM = trimmed.includes('ص') || trimmed.toLowerCase().includes('am');

  const match = trimmed.match(/(\d{1,2}):(\d{2})/);
  if (!match) {
    throw new Error(`Unable to parse time format from: ${timeStr}`);
  }

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Out of range time values in: ${timeStr}`);
  }

  if (isPM && hours < 12) {
    hours += 12;
  } else if (isAM && hours === 12) {
    hours = 0;
  }

  return hours * 60 + minutes;
}

/**
 * Formats minutes from midnight into 12-hour Arabic string (e.g. 09:30 ص).
 */
export function formatMinutesToArabicTime(totalMinutes: number): string {
  const normalized = Math.max(0, Math.min(1439, totalMinutes));
  const rawHours = Math.floor(normalized / 60);
  const minutes = normalized % 60;

  const isPM = rawHours >= 12;
  const displayHours = rawHours % 12 || 12;
  const suffix = isPM ? 'م' : 'ص';

  const hh = displayHours.toString().padStart(2, '0');
  const mm = minutes.toString().padStart(2, '0');

  return `${hh}:${mm} ${suffix}`;
}

/**
 * Calculates elapsed shift duration and percentage bounded between 0% and 100%.
 */
export function calculateShiftProgress(
  shiftStart?: string | null,
  shiftEnd?: string | null,
  currentTimeMinutes?: number
): ShiftProgressResult {
  if (!shiftStart || !shiftEnd || shiftStart === '--' || shiftEnd === '--') {
    return {
      elapsedMinutes: 0,
      totalMinutes: 0,
      progressPercentage: 0,
    };
  }

  let startMins: number;
  let endMins: number;

  try {
    startMins = parseTimeToMinutes(shiftStart);
    endMins = parseTimeToMinutes(shiftEnd);
  } catch {
    return {
      elapsedMinutes: 0,
      totalMinutes: 0,
      progressPercentage: 0,
    };
  }

  // If shift spans midnight (e.g. 20:00 to 02:00)
  if (endMins < startMins) {
    endMins += 24 * 60;
  }

  const totalMinutes = Math.max(1, endMins - startMins);

  const nowMins = currentTimeMinutes !== undefined
    ? currentTimeMinutes
    : new Date().getHours() * 60 + new Date().getMinutes();

  let effectiveNow = nowMins;
  if (endMins > 1440 && nowMins < startMins) {
    effectiveNow += 24 * 60;
  }

  const elapsedMinutes = Math.max(0, Math.min(totalMinutes, effectiveNow - startMins));
  const progressPercentage = Math.round((elapsedMinutes / totalMinutes) * 100);

  return {
    elapsedMinutes,
    totalMinutes,
    progressPercentage: Math.max(0, Math.min(100, progressPercentage)),
  };
}

/**
 * Calculates doctor punctuality percentage (0–100%) based on scheduled start vs actual punch-in.
 */
export function calculatePunctualityScore(
  scheduledStart?: string | null,
  actualClockIn?: string | null,
  approvedDelayTime?: string | null
): number {
  if (!scheduledStart || !actualClockIn || scheduledStart === '--' || actualClockIn === '--') {
    return 100; // Default when pending or punctuality tracking is not yet checked
  }

  try {
    const effectiveScheduled =
      approvedDelayTime && approvedDelayTime !== '--' ? approvedDelayTime : scheduledStart;
    const scheduledMins = parseTimeToMinutes(effectiveScheduled);
    const clockInMins = parseTimeToMinutes(actualClockIn);

    if (clockInMins <= scheduledMins) {
      return 100; // Arrived early or within approved delay permission
    }

    const delayMinutes = clockInMins - scheduledMins;
    // Reduce score by 2% per minute of delay, floor at 50% for attendance
    return Math.max(50, Math.round(100 - delayMinutes * 2));
  } catch {
    return 100;
  }
}
