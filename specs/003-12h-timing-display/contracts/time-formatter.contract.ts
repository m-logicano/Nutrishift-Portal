/**
 * Contract: Centralized 12-Hour Time Formatter
 * Path: src/lib/formatters/time.ts
 */

export interface TimeFormatOptions {
  locale?: string;
  padZero?: boolean;
  showSeconds?: boolean;
  fallback?: string;
}

export interface TimeRangeFormatOptions extends TimeFormatOptions {
  separator?: string;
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
export declare function formatTime12h(
  input: string | Date | number | null | undefined,
  options?: TimeFormatOptions
): string;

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
export declare function formatTimeRange12h(
  fromTime: string | Date | number | null | undefined,
  toTime: string | Date | number | null | undefined,
  options?: TimeRangeFormatOptions
): string;

/**
 * Backward compatibility alias for formatTime12h.
 * Replaces the local formatSlotTime in ReceptionSlotGrid.tsx.
 */
export declare function formatSlotTime(
  isoOrHHmm: string | null | undefined,
  locale?: string
): string;
