/**
 * Staff Name and Schedule Formatter Utilities
 * Location: src/modules/roster/domain/schedule-formatter.ts
 */

import { formatTimeRange12h } from '@/lib/formatters/time';

const HONORIFICS_MAP: Record<string, string> = {
  'د.': 'د.',
  'د': 'د.',
  'د/': 'د.',
  'دكتور': 'د.',
  'دكتورة': 'د.',
  'أ.': 'أ.',
  'أ': 'أ.',
  'أستاذ': 'أ.',
  'أستاذة': 'أ.',
  'م.': 'م.',
  'مهندس': 'م.',
  'مهندسة': 'م.',
  'dr.': 'Dr.',
  'dr': 'Dr.',
  'mr.': 'Mr.',
  'ms.': 'Ms.',
  'mrs.': 'Mrs.',
};

/**
 * Robust formatter for staff and doctor names in calendar pills and compact badges.
 *
 * Prevents the single-letter truncation bug where "د. محمود مصطفى" was rendered as just "د".
 * Strips secondary parenthetical roles (e.g. "(المحاسب المالي)") and formats titles cleanly.
 *
 * @example
 * formatStaffDisplayName('د. محمود مصطفى') // 'د. محمود'
 * formatStaffDisplayName('أ. سارة إبراهيم (مكتب الاستقبال)') // 'أ. سارة'
 * formatStaffDisplayName('أحمد كمال (المحاسب المالي)') // 'أحمد كمال'
 * formatStaffDisplayName('فريق التمريض الإكلينيكي') // 'فريق التمريض'
 */
export function formatStaffDisplayName(
  fullName: string,
  options?: {
    compact?: boolean;
    maxChars?: number;
  }
): string {
  if (!fullName || typeof fullName !== 'string') {
    return '';
  }

  // 1. Remove parenthetical descriptions like "(المحاسب المالي)" or "(مكتب الاستقبال)"
  const cleanName = fullName.replace(/\s*\([^)]*\)/g, '').trim();

  // 2. Tokenize words
  const parts = cleanName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0] || '';

  const firstToken = (parts[0] || '').toLowerCase().trim();
  const matchedTitle = HONORIFICS_MAP[firstToken];

  if (matchedTitle) {
    // There is an honorific (e.g. "د." or "أ.")
    // Ensure we take the actual first name following the title
    const actualFirstName = parts[1] || '';
    if (actualFirstName) {
      return `${matchedTitle} ${actualFirstName}`;
    }
    return parts[0] || '';
  }

  // Handle special organizational names e.g. "فريق التمريض الإكلينيكي"
  if (firstToken === 'فريق' && parts[1]) {
    return `${parts[0]} ${parts[1]}`;
  }

  // For regular names:
  // If first token is 1 char (like stray "د" or "أ" without period), combine with next
  if (parts[0] && parts[0].length <= 2 && parts[1]) {
    return `${parts[0]}. ${parts[1]}`;
  }

  if (options?.compact) {
    return parts[0] || '';
  }

  // If first 2 names are concise, return them (e.g. "أحمد كمال")
  if (parts.length >= 2) {
    const twoNames = `${parts[0]} ${parts[1]}`;
    if (twoNames.length <= (options?.maxChars || 15)) {
      return twoNames;
    }
  }

  return parts[0] || '';
}

/**
 * Returns a standardized time range string formatted in 12-hour Arabic (ص/م) for RTL/LTR safety.
 * @example formatTimeRange('09:00', '17:00') // '09:00 ص – 05:00 م'
 */
export function formatTimeRange(
  fromTime: string,
  toTime: string,
  options?: { locale?: string }
): string {
  if (!fromTime || !toTime) return '';
  return formatTimeRange12h(fromTime, toTime, {
    locale: options?.locale ?? 'ar',
    padZero: true,
  });
}
