/**
 * Deterministic Date Formatter & Parser for Nutrishift Portal
 *
 * Enforces DD/MM/YYYY (Day/Month/Year) formatting across all medical,
 * administrative, and patient surfaces, preventing accidental month/day confusion.
 *
 * Rules:
 * - §1: Fail Loud / Clean fallbacks when explicitly configured.
 * - §2: No hardcoded magic values.
 * - §6: Pure functions, zero timezone drift on calendar dates.
 */

export interface DateFormatOptions {
  /**
   * Fallback string when input is null, undefined, empty, or unparseable.
   * Defaults to '—'.
   */
  fallback?: string;

  /**
   * Separator delimiter. Defaults to '/'.
   */
  delimiter?: '/' | '-' | '.';
}

/**
 * Validates if the given year is a leap year.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Returns the maximum days in a given month and year.
 */
export function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 0;
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month)) {
    return 30;
  }
  return 31;
}

/**
 * Formats any supported date input into 'DD/MM/YYYY'.
 *
 * Guarantees zero timezone shifting for ISO date strings ('YYYY-MM-DD').
 */
export function formatDateDDMMYYYY(
  input: string | Date | number | null | undefined,
  options: DateFormatOptions = {}
): string {
  const fallback = options.fallback ?? '—';
  const delimiter = options.delimiter ?? '/';

  if (input === null || input === undefined || input === '') {
    return fallback;
  }

  // Handle pure or ISO date strings
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return fallback;

    // Already in DD/MM/YYYY or DD-MM-YYYY format
    const dmyMatch = trimmed.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
    if (dmyMatch) {
      const d = dmyMatch[1].padStart(2, '0');
      const m = dmyMatch[2].padStart(2, '0');
      const y = dmyMatch[3];
      return `${d}${delimiter}${m}${delimiter}${y}`;
    }

    // Standard ISO 'YYYY-MM-DD' or 'YYYY-MM-DD...'
    const isoMatch = trimmed.match(/^(\d{4})[/\-](\d{1,2})[/\-](\d{1,2})/);
    if (isoMatch) {
      const y = isoMatch[1];
      const m = isoMatch[2].padStart(2, '0');
      const d = isoMatch[3].padStart(2, '0');
      return `${d}${delimiter}${m}${delimiter}${y}`;
    }

    // Try parsing as generic Date string
    const parsedDate = new Date(trimmed);
    if (Number.isNaN(parsedDate.getTime())) {
      return fallback;
    }
    const d = String(parsedDate.getDate()).padStart(2, '0');
    const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const y = String(parsedDate.getFullYear());
    return `${d}${delimiter}${m}${delimiter}${y}`;
  }

  // Handle Date objects
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      return fallback;
    }
    const d = String(input.getDate()).padStart(2, '0');
    const m = String(input.getMonth() + 1).padStart(2, '0');
    const y = String(input.getFullYear());
    return `${d}${delimiter}${m}${delimiter}${y}`;
  }

  // Handle numeric timestamps
  if (typeof input === 'number') {
    if (Number.isNaN(input)) return fallback;
    const date = new Date(input);
    if (Number.isNaN(date.getTime())) return fallback;
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = String(date.getFullYear());
    return `${d}${delimiter}${m}${delimiter}${y}`;
  }

  return fallback;
}

/**
 * Checks if a string conforms to a valid DD/MM/YYYY date.
 */
export function isValidDDMMYYYY(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);

  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDays = getDaysInMonth(year, month);
  if (day < 1 || day > maxDays) return false;

  return true;
}

/**
 * Parses a 'DD/MM/YYYY' (or 'DD-MM-YYYY') formatted string into standard ISO 'YYYY-MM-DD'.
 *
 * Returns null if the string is empty or invalid.
 */
export function parseDDMMYYYYToISO(dmyStr: string | null | undefined): string | null {
  if (!dmyStr) return null;
  const trimmed = dmyStr.trim();
  const match = trimmed.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (!match) return null;

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);

  if (year < 1900 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  const maxDays = getDaysInMonth(year, month);
  if (day < 1 || day > maxDays) return null;

  const y = String(year);
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
