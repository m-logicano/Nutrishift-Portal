/**
 * Unified 12-Hour Time Formatter for Nutrishift Portal
 *
 * Provides deterministic, high-performance time formatting for both client and server.
 * Ensures consistent 12-hour presentation with localized period indicators (Arabic ص/م or English AM/PM)
 * and Latin numerals across all medical, administrative, and patient surfaces.
 */

export interface TimeFormatOptions {
  /**
   * Target locale ('ar' | 'en' | 'ar-EG' | etc.). Defaults to 'ar'.
   * 'ar', 'sa', 'eg', 'ae' resolve to Arabic ('ص' / 'م').
   * All other locales resolve to English ('AM' / 'PM').
   */
  locale?: string;

  /**
   * If true, pads hours 1-9 with a leading zero (e.g. '09:30 ص' instead of '9:30 ص').
   * Defaults to false (natural readable format).
   */
  padZero?: boolean;

  /**
   * If true, includes seconds in the output (e.g. '02:30:45 م').
   * Defaults to false.
   */
  showSeconds?: boolean;

  /**
   * Fallback string to return if input is null, undefined, empty, or unparseable.
   * Defaults to '—'.
   */
  fallback?: string;
}

export interface ParsedTimeParts {
  rawHours: number;
  rawMinutes: number;
  rawSeconds: number;
  hours12: number;
  isPM: boolean;
  period: 'ص' | 'م' | 'AM' | 'PM';
  minutesStr: string;
  secondsStr: string;
}

export interface TimeRangeFormatOptions extends TimeFormatOptions {
  /**
   * Separator string between start and end times.
   * Defaults to ' – ' (en-dash with spaces).
   */
  separator?: string;
}

/**
 * Checks if a given locale string corresponds to Arabic.
 */
export function isArabicLocale(locale: string = 'ar'): boolean {
  if (!locale) return true;
  const l = locale.toLowerCase().trim();
  return (
    l.startsWith('ar') ||
    ['eg', 'sa', 'ae', 'kw', 'qa', 'bh', 'om', 'jo', 'lb', 'sy', 'iq', 'ye', 'sd', 'ly', 'tn', 'dz', 'ma'].includes(l)
  );
}

/**
 * Deterministically parses a time input into components without timezone shifting.
 * Returns null if input cannot be parsed into a valid hour/minute.
 */
export function parseTimeParts(
  input: string | Date | number | null | undefined,
  locale: string = 'ar'
): ParsedTimeParts | null {
  if (input === null || input === undefined) {
    return null;
  }

  let rawHours: number;
  let rawMinutes: number;
  let rawSeconds = 0;

  if (typeof input === 'number') {
    if (isNaN(input)) return null;
    const date = new Date(input);
    if (isNaN(date.getTime())) return null;
    rawHours = date.getHours();
    rawMinutes = date.getMinutes();
    rawSeconds = date.getSeconds();
  } else if (input instanceof Date) {
    if (isNaN(input.getTime())) return null;
    rawHours = input.getHours();
    rawMinutes = input.getMinutes();
    rawSeconds = input.getSeconds();
  } else if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    // Handle ISO string: extract time substring after 'T' if present
    let timePart = trimmed;
    if (trimmed.includes('T')) {
      const splitT = trimmed.split('T')[1];
      if (!splitT) return null;
      // Strip timezone offset (+02:00, Z, etc.)
      timePart = splitT.split(/[Z+-]/)[0] || '';
    }

    // Must match HH:mm or HH:mm:ss
    const match = timePart.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!match) {
      // Attempt Date parse for full date strings without T (e.g. "2026-11-01 14:30:00")
      const parsedDate = new Date(trimmed);
      if (!isNaN(parsedDate.getTime()) && trimmed.includes(' ')) {
        rawHours = parsedDate.getHours();
        rawMinutes = parsedDate.getMinutes();
        rawSeconds = parsedDate.getSeconds();
      } else {
        return null;
      }
    } else {
      rawHours = parseInt(match[1], 10);
      rawMinutes = parseInt(match[2], 10);
      rawSeconds = match[3] ? parseInt(match[3], 10) : 0;
    }
  } else {
    return null;
  }

  // Validate ranges
  if (rawHours < 0 || rawHours > 23 || rawMinutes < 0 || rawMinutes > 59 || rawSeconds < 0 || rawSeconds > 59) {
    return null;
  }

  const isPM = rawHours >= 12;
  const isAr = isArabicLocale(locale);
  const period: 'ص' | 'م' | 'AM' | 'PM' = isAr ? (isPM ? 'م' : 'ص') : (isPM ? 'PM' : 'AM');
  const hours12 = rawHours % 12 || 12;
  const minutesStr = String(rawMinutes).padStart(2, '0');
  const secondsStr = String(rawSeconds).padStart(2, '0');

  return {
    rawHours,
    rawMinutes,
    rawSeconds,
    hours12,
    isPM,
    period,
    minutesStr,
    secondsStr,
  };
}

/**
 * Formats any time representation into a 12-hour formatted string.
 *
 * Supported inputs:
 * - "HH:mm" (e.g. "14:30")
 * - "HH:mm:ss" (e.g. "14:30:00")
 * - ISO Datetime (e.g. "2026-11-01T14:30:00+02:00" or "2026-11-01T14:30:00Z")
 * - JavaScript Date instance
 * - Unix timestamp in milliseconds
 * - null / undefined / empty string -> returns options.fallback || "—"
 *
 * @param input The time input to format
 * @param options Formatting options (locale, padZero, showSeconds, fallback)
 * @returns Formatted 12-hour string (e.g. "2:30 م" or "2:30 PM")
 */
export function formatTime12h(
  input: string | Date | number | null | undefined,
  options?: TimeFormatOptions
): string {
  const fallback = options?.fallback ?? '—';
  const locale = options?.locale ?? 'ar';

  const parts = parseTimeParts(input, locale);
  if (!parts) {
    return fallback;
  }

  const hoursStr = options?.padZero ? String(parts.hours12).padStart(2, '0') : String(parts.hours12);
  const timeCore = `${hoursStr}:${parts.minutesStr}${options?.showSeconds ? `:${parts.secondsStr}` : ''}`;

  return `${timeCore} ${parts.period}`;
}

/**
 * Formats a start and end time into a 12-hour range string.
 *
 * Example:
 * formatTimeRange12h("09:00", "21:00", { locale: "ar" })
 * => "9:00 ص – 9:00 م"
 *
 * @param fromTime Start time string or Date
 * @param toTime End time string or Date
 * @param options Formatting options (locale, separator, fallback)
 * @returns Formatted range string
 */
export function formatTimeRange12h(
  fromTime: string | Date | number | null | undefined,
  toTime: string | Date | number | null | undefined,
  options?: TimeRangeFormatOptions
): string {
  const fallback = options?.fallback ?? '—';
  const separator = options?.separator ?? ' – ';

  const startFormatted = formatTime12h(fromTime, options);
  const endFormatted = formatTime12h(toTime, options);

  if (startFormatted === fallback && endFormatted === fallback) {
    return fallback;
  }
  if (startFormatted === fallback) {
    return endFormatted;
  }
  if (endFormatted === fallback) {
    return startFormatted;
  }

  return `${startFormatted}${separator}${endFormatted}`;
}

/**
 * Backward compatibility alias for formatTime12h.
 * Preserves the exact signature previously defined locally in ReceptionSlotGrid.tsx.
 */
export function formatSlotTime(
  isoOrHHmm: string | null | undefined,
  locale: string = 'ar'
): string {
  return formatTime12h(isoOrHHmm, { locale });
}
