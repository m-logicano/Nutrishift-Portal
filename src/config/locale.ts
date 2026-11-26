import type { SupportedLocale } from '@/lib/i18n/types';

/**
 * Binary admin/portal UI language code safely serializable across Next.js RSC boundaries.
 */
export type AdminUiLocale = 'ar' | 'en';
export type TextDirection = 'rtl' | 'ltr';
export type AdminIntlLocale = 'ar-EG' | 'en-US';

export interface AdminLocaleResolution {
  readonly locale: AdminUiLocale;
  readonly dir: TextDirection;
  readonly intlLocale: AdminIntlLocale;
}

/**
 * Centralized locale resolution configuration.
 * Adheres strictly to Constitution Principle II (No Hardcoded Values).
 */
export const LOCALE_CONFIG = {
  cookieNames: ['NEXT_LOCALE', 'NS_LOCALE'] as const,
  supportedLocales: ['sa', 'eg', 'ae', 'ar', 'en'] as const satisfies readonly SupportedLocale[],
  englishLocaleCode: 'en' as const,
  defaultUiLocale: 'ar' as const satisfies AdminUiLocale,
  dirByUiLocale: {
    ar: 'rtl',
    en: 'ltr',
  } as const satisfies Record<AdminUiLocale, TextDirection>,
  intlByUiLocale: {
    ar: 'ar-EG',
    en: 'en-US',
  } as const satisfies Record<AdminUiLocale, AdminIntlLocale>,
} as const;
