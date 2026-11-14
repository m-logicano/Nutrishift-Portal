/**
 * Contract: Admin Shell & Scalable Localization Interfaces
 * Feature: 047-locale-architecture-refactor
 * Adheres to Constitution Principle I (Fail Loud), II (No Hardcoded Values) & VI (Strict Type Safety)
 */

import type { SupportedLocale } from '@/lib/i18n/types';
import type { AdminShellTranslations, PortalTranslations } from '@/lib/i18n/dictionaries';

export interface AdminShellLocalizationContract {
  /**
   * Resolves the complete, strictly-typed portal translations for the given locale.
   * Never returns undefined or fallback defaults.
   */
  getTranslations(locale: SupportedLocale): PortalTranslations;

  /**
   * Returns whether the given locale is Arabic or an Arabic regional dialect.
   */
  isArabic(locale: SupportedLocale | string): boolean;

  /**
   * Persists the selected locale to cookies and synchronizes document direction and language attributes.
   */
  switchLocale(nextLocale: SupportedLocale): void;
}
