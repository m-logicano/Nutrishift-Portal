import type { WorkingWindow } from '../infrastructure/schedule.repo';

/**
 * Formats practitioner working windows into human-readable text.
 * Default output is the original English format, with optional locale support for translations.
 */
export function formatWorkingWindows(
  windows: WorkingWindow[],
  locale: string = 'en'
): string {
  const isAr = locale.startsWith('ar') || ['sa', 'eg', 'ae', 'ar'].includes(locale);
  if (!windows || windows.length === 0) {
    return isAr ? 'لا يوجد دوام في هذا اليوم' : 'No working hours on this day';
  }
  return windows
    .map((w) => {
      const formatTime = (hhmm: string) => {
        const [h, m] = hhmm.split(':').map(Number);
        const hours = h ?? 0;
        const minutes = String(m ?? 0).padStart(2, '0');
        const period = isAr ? (hours < 12 ? 'ص' : 'م') : (hours < 12 ? 'AM' : 'PM');
        const displayH = hours % 12 || 12;
        return `${displayH}:${minutes} ${period}`;
      };
      return `${formatTime(w.fromTime)} - ${formatTime(w.toTime)}`;
    })
    .join(' | ');
}
