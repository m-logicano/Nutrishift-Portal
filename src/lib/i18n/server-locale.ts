import { cookies } from 'next/headers';
import {
  LOCALE_CONFIG,
  type AdminLocaleResolution,
  type AdminUiLocale,
} from '@/config/locale';

function buildResolution(locale: AdminUiLocale): AdminLocaleResolution {
  return {
    locale,
    dir: LOCALE_CONFIG.dirByUiLocale[locale],
    intlLocale: LOCALE_CONFIG.intlByUiLocale[locale],
  };
}

/**
 * Resolves a raw locale cookie value into the canonical binary UI locale, direction, and Intl tag.
 * Logs a structured warning if a non-empty cookie carries an unrecognized locale code.
 */
export function resolveLocaleFromRawValue(
  rawLocale: string | null | undefined
): AdminLocaleResolution {
  const normalized = (rawLocale ?? '').trim().toLowerCase();
  if (!normalized) {
    return buildResolution(LOCALE_CONFIG.defaultUiLocale);
  }

  const isSupported = (LOCALE_CONFIG.supportedLocales as readonly string[]).includes(normalized);
  if (!isSupported) {
    console.warn(
      `[resolveAdminLocale] Unrecognized locale cookie value="${rawLocale}"; using configured default="${LOCALE_CONFIG.defaultUiLocale}".`
    );
    return buildResolution(LOCALE_CONFIG.defaultUiLocale);
  }

  const uiLocale: AdminUiLocale =
    normalized === LOCALE_CONFIG.englishLocaleCode ? 'en' : 'ar';
  return buildResolution(uiLocale);
}

/**
 * Server-only helper resolving the active admin UI locale from Next.js request cookies.
 */
export async function resolveAdminLocale(): Promise<AdminLocaleResolution> {
  const cookieStore = await cookies();
  let rawLocale: string | undefined;

  for (const cookieName of LOCALE_CONFIG.cookieNames) {
    const candidate = cookieStore.get(cookieName)?.value;
    if (candidate) {
      rawLocale = candidate;
      break;
    }
  }

  return resolveLocaleFromRawValue(rawLocale);
}
