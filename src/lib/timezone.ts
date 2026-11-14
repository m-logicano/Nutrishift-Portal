/**
 * Clinic Timezone Utilities
 *
 * Ensures all appointment dates, slot generations, past-slot filters,
 * and Redis TTL calculations are anchored to the physical clinic location
 * (Egypt / UTC+2 or UTC+3 during DST by default, or configurable via env/options),
 * regardless of host server UTC time.
 */

export const CLINIC_TIMEZONE: string =
  process.env.NEXT_PUBLIC_CLINIC_TIMEZONE ||
  process.env.CLINIC_TIMEZONE ||
  'Africa/Cairo';

// ============================================================================
// Scalable Formatter Cache
// Prevents costly repeated Intl.DateTimeFormat instantiation in high-throughput loops
// ============================================================================

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();
const weekdayFormatterCache = new Map<string, Intl.DateTimeFormat>();
const offsetFormatterCache = new Map<string, Intl.DateTimeFormat>();
const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = dateFormatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    dateFormatterCache.set(timeZone, f);
  }
  return f;
}

function getTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = timeFormatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    });
    timeFormatterCache.set(timeZone, f);
  }
  return f;
}

function getWeekdayFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = weekdayFormatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
    });
    weekdayFormatterCache.set(timeZone, f);
  }
  return f;
}

function getOffsetFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = offsetFormatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    });
    offsetFormatterCache.set(timeZone, f);
  }
  return f;
}

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = dateTimeFormatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    dateTimeFormatterCache.set(timeZone, f);
  }
  return f;
}

/**
 * Safely parses any supported date representation into a valid Date object.
 * Throws an explicit Error if invalid (Rule §1: Fail Loud).
 */
export function toSafeDate(input?: Date | string | number | null): Date {
  if (input === null || input === undefined) {
    return new Date();
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`[toSafeDate] Invalid date input provided: "${String(input)}"`);
  }
  return date;
}

/**
 * Returns the current date in the specified or clinic timezone formatted as 'YYYY-MM-DD'.
 */
export function getClinicToday(
  date?: Date | string | number | null,
  timeZone: string = CLINIC_TIMEZONE
): string {
  const d = toSafeDate(date);
  return getDateFormatter(timeZone).format(d);
}

/**
 * Adds a signed integer number of calendar days to a date anchored in the clinic timezone.
 * Anchors calendar math at 12:00:00Z so DST transitions (23h/25h days) never skip or duplicate a day.
 */
export function addClinicDays(
  days: number,
  fromDate?: Date | string | number | null,
  timeZone: string = CLINIC_TIMEZONE
): string {
  if (!Number.isInteger(days)) {
    throw new Error(`[addClinicDays] Expected integer day offset, received: ${String(days)}`);
  }
  const trimmed = typeof fromDate === 'string' ? fromDate.trim() : '';
  const baseIso = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? (toSafeDate(`${trimmed}T12:00:00Z`), trimmed)
    : getClinicToday(fromDate, timeZone);

  const anchor = toSafeDate(`${baseIso}T12:00:00Z`);
  anchor.setUTCDate(anchor.getUTCDate() + days);
  return getDateFormatter('UTC').format(anchor);
}

/**
 * Returns current minutes from midnight (0–1439) in the specified or clinic timezone.
 */
export function getClinicNowMinutes(
  date?: Date | string | number | null,
  timeZone: string = CLINIC_TIMEZONE
): number {
  const d = toSafeDate(date);
  const parts = getTimeFormatter(timeZone).formatToParts(d);
  let hour = 0;
  let minute = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.type === 'hour') hour = parseInt(part.value, 10);
    if (part.type === 'minute') minute = parseInt(part.value, 10);
  }
  return (hour % 24) * 60 + minute;
}

/**
 * Returns the day of the week ('Monday', 'Tuesday', etc.) for a 'YYYY-MM-DD' date in Cairo/clinic timezone.
 */
export function getClinicDayOfWeek(
  isoDate: string,
  timeZone: string = CLINIC_TIMEZONE
): string {
  // Anchor to 12:00:00 UTC to safely avoid date line boundaries
  const sample = new Date(`${isoDate}T12:00:00Z`);
  return getWeekdayFormatter(timeZone).format(sample);
}

/**
 * Dynamically resolves the clinic UTC offset (+02:00 or +03:00) for a given date.
 */
export function getCairoOffset(
  dateStr: string,
  timeZone: string = CLINIC_TIMEZONE
): string {
  const sample = new Date(`${dateStr}T12:00:00Z`);
  const parts = getOffsetFormatter(timeZone).formatToParts(sample);
  const tzName = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT+2';
  const match = tzName.match(/GMT([+-])(\d+)(?::(\d+))?/);
  if (!match) return '+02:00';
  const sign = match[1];
  const hours = match[2].padStart(2, '0');
  const mins = (match[3] || '0').padStart(2, '0');
  return `${sign}${hours}:${mins}`;
}

/**
 * Calculates remaining seconds until 23:59:59 on the specified date in the clinic timezone.
 * Returns at least `floorSeconds` (default 3600) as a safety margin.
 */
export function getClinicEndOfDayTTL(
  dateStr: string,
  floorSeconds = 3600,
  fromDate?: Date | string | number | null,
  timeZone: string = CLINIC_TIMEZONE
): number {
  const from = toSafeDate(fromDate);
  const offset = getCairoOffset(dateStr, timeZone);
  const midnight = new Date(`${dateStr}T23:59:59${offset}`);
  const diffSeconds = Math.floor((midnight.getTime() - from.getTime()) / 1000);
  return Math.max(diffSeconds, floorSeconds);
}

/**
 * Regex enforcing standard MariaDB/MySQL DATETIME format: YYYY-MM-DD HH:mm:ss
 * Prevents MySQLdb.OperationalError (1292, "Incorrect datetime value") caused by ISO 8601 'T'/'Z'
 */
export const MARIADB_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

/**
 * Validates whether a value conforms strictly to MariaDB DATETIME format (YYYY-MM-DD HH:mm:ss).
 */
export function isValidMariaDbDateTime(value: unknown): value is string {
  if (typeof value !== 'string' || !MARIADB_DATETIME_REGEX.test(value)) {
    return false;
  }
  const [datePart, timePart] = value.split(' ');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, min, sec] = timePart.split(':').map(Number);
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (hour < 0 || hour > 23 || min < 0 || min > 59 || sec < 0 || sec > 59) return false;
  return true;
}

/**
 * Formats any Date, ISO string, or timestamp into standard MariaDB/ERPNext DATETIME format ('YYYY-MM-DD HH:mm:ss')
 * dynamically anchored to the specified or configured clinic timezone.
 *
 * Scalable: Reuses cached Intl formatters and extracts parts in a single O(n) pass.
 * Dynamic: Supports any IANA timezone, custom overrides, and polymorphic inputs (Date, ISO string, epoch).
 */
export function formatClinicDateTime(
  date?: Date | string | number | null,
  timeZone: string = CLINIC_TIMEZONE
): string {
  const d = toSafeDate(date);
  const formatter = getDateTimeFormatter(timeZone);
  const parts = formatter.formatToParts(d);

  let year = '0000';
  let month = '00';
  let day = '00';
  let hour = '00';
  let minute = '00';
  let second = '00';

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    switch (part.type) {
      case 'year':
        year = part.value;
        break;
      case 'month':
        month = part.value;
        break;
      case 'day':
        day = part.value;
        break;
      case 'hour':
        hour = part.value;
        break;
      case 'minute':
        minute = part.value;
        break;
      case 'second':
        second = part.value;
        break;
      default:
        break;
    }
  }

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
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

// Re-export presentation date formatting utilities (DD/MM/YYYY)
export {
  formatDateDDMMYYYY,
  isValidDDMMYYYY,
  parseDDMMYYYYToISO,
  isLeapYear,
  getDaysInMonth,
  type DateFormatOptions,
} from './formatters/date';
