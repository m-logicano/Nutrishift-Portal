/**
 * Clinic Timezone Utilities (Africa/Cairo)
 *
 * Ensures all appointment dates, slot generations, past-slot filters,
 * and Redis TTL calculations are anchored to the physical clinic location
 * (Egypt / UTC+2 or UTC+3 during DST), regardless of server UTC time.
 */

export const CLINIC_TIMEZONE = 'Africa/Cairo';

/**
 * Returns the current date in Cairo timezone formatted as 'YYYY-MM-DD'.
 */
export function getClinicToday(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

/**
 * Returns current minutes from midnight (0–1439) in Cairo timezone.
 */
export function getClinicNowMinutes(date: Date = new Date()): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CLINIC_TIMEZONE,
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  let hour = 0;
  let minute = 0;
  for (const part of parts) {
    if (part.type === 'hour') hour = parseInt(part.value, 10);
    if (part.type === 'minute') minute = parseInt(part.value, 10);
  }
  return (hour % 24) * 60 + minute;
}

/**
 * Returns the day of the week ('Monday', 'Tuesday', etc.) for a 'YYYY-MM-DD' date in Cairo.
 */
export function getClinicDayOfWeek(isoDate: string): string {
  // Anchor to 12:00:00 UTC to safely avoid date line boundaries
  const sample = new Date(`${isoDate}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: CLINIC_TIMEZONE,
    weekday: 'long',
  }).format(sample);
}

/**
 * Dynamically resolves the Cairo UTC offset (+02:00 or +03:00) for a given date.
 */
export function getCairoOffset(dateStr: string): string {
  const sample = new Date(`${dateStr}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CLINIC_TIMEZONE,
    timeZoneName: 'shortOffset',
  }).formatToParts(sample);
  const tzName = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT+2';
  const match = tzName.match(/GMT([+-])(\d+)(?::(\d+))?/);
  if (!match) return '+02:00';
  const sign = match[1];
  const hours = match[2].padStart(2, '0');
  const mins = (match[3] || '0').padStart(2, '0');
  return `${sign}${hours}:${mins}`;
}

/**
 * Calculates remaining seconds until 23:59:59 on the specified date in Cairo timezone.
 * Returns at least `floorSeconds` (default 3600) as a safety margin.
 */
export function getClinicEndOfDayTTL(
  dateStr: string,
  floorSeconds = 3600,
  fromDate: Date = new Date()
): number {
  const offset = getCairoOffset(dateStr);
  const midnight = new Date(`${dateStr}T23:59:59${offset}`);
  const diffSeconds = Math.floor((midnight.getTime() - fromDate.getTime()) / 1000);
  return Math.max(diffSeconds, floorSeconds);
}


// Re-export presentation time formatting utilities
export {
  formatTime12h,
  formatTimeRange12h,
  formatSlotTime,
  isArabicLocale,
  parseTimeParts,
  type TimeFormatOptions,
  type TimeRangeFormatOptions,
  type ParsedTimeParts,
} from './formatters/time';
