import type { AdminUiLocale } from '@/config/locale';
import { investigationsCopyAr, type InvestigationsCopy } from './investigations.ar';
import { investigationsCopyEn } from './investigations.en';

/**
 * Pure bilingual copy resolver for Clinical Investigations (safe in Server and Client components).
 */
export function getInvestigationsCopy(locale: AdminUiLocale): InvestigationsCopy {
  return locale === 'en'
    ? (investigationsCopyEn as unknown as InvestigationsCopy)
    : investigationsCopyAr;
}
