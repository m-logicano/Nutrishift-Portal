import type { WorkingWindow } from '../infrastructure/schedule.repo';
import { formatTimeRange12h, isArabicLocale } from '@/lib/formatters/time';

/**
 * Formats practitioner working windows into human-readable text.
 * Default output is English format, with optional locale support for translations.
 */
export function formatWorkingWindows(
  windows: WorkingWindow[],
  locale: string = 'en'
): string {
  const isAr = isArabicLocale(locale);
  if (!windows || windows.length === 0) {
    return isAr ? 'لا يوجد دوام في هذا اليوم' : 'No working hours on this day';
  }

  // Ensure windows are displayed in logical chronological day order
  const sorted = [...windows].sort((a, b) => a.fromTime.localeCompare(b.fromTime));

  return sorted
    .map((w) => formatTimeRange12h(w.fromTime, w.toTime, { locale, separator: ' - ' }))
    .join(' | ');
}
