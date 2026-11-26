import type { AdminUiLocale } from '@/config/locale';
import { diagnosticsCopyAr } from './diagnostics.ar';
import { diagnosticsCopyEn, type DiagnosticsCopy } from './diagnostics.en';

/**
 * Pure bilingual selector for Diagnostics & InBody copy (safe in both Server and Client modules).
 */
export function getDiagnosticsCopy(locale: AdminUiLocale): DiagnosticsCopy {
  return locale === 'en' ? diagnosticsCopyEn : diagnosticsCopyAr;
}
