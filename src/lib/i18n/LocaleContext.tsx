'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { SupportedLocale, LocaleConfig, LOCALES_CONFIG } from './types';
import { PortalTranslations, getPortalTranslations } from './dictionaries';

interface LocaleContextType {
  locale: SupportedLocale;
  config: LocaleConfig;
  t: PortalTranslations;
  setLocale: (locale: SupportedLocale) => void;
  formatPrice: (amount: number) => string;
}

const LocaleContext = createContext<LocaleContextType | null>(null);

function detectInitialLocale(): SupportedLocale {
  if (typeof window !== 'undefined') {
    // 1. Check URL search param (?locale= or ?country=)
    const params = new URLSearchParams(window.location.search);
    const paramLocale = (params.get('locale') || params.get('country'))?.toLowerCase();
    const supported: SupportedLocale[] = ['sa', 'eg', 'ae', 'ar', 'en'];
    if (paramLocale && supported.includes(paramLocale as SupportedLocale)) {
      return paramLocale as SupportedLocale;
    }

    // 2. Check Cookie
    const cookies = document.cookie.split(';').map((c) => c.trim());
    const nextLocaleCookie = cookies.find((c) => c.startsWith('NEXT_LOCALE=') || c.startsWith('NS_LOCALE='));
    if (nextLocaleCookie) {
      const val = nextLocaleCookie.split('=')[1]?.toLowerCase();
      if (supported.includes(val as SupportedLocale)) {
        return val as SupportedLocale;
      }
    }

    // 3. Check localStorage
    try {
      const saved = localStorage.getItem('ghost_site_lang')?.toLowerCase();
      if (saved && supported.includes(saved as SupportedLocale)) {
        return saved as SupportedLocale;
      }
    } catch {}

    // 4. Check document html lang
    const htmlLang = document.documentElement.getAttribute('lang')?.toLowerCase();
    if (htmlLang === 'en' || htmlLang?.startsWith('en-')) {
      return 'en';
    }
  }

  return 'eg'; // Default to Egypt for Nutrishift local clinic
}

function persistLocale(locale: SupportedLocale) {
  if (typeof window === 'undefined') return;

  const isProd = window.location.hostname.includes('nutri-shift.com');
  const domainPart = isProd ? '; domain=.nutri-shift.com' : '';
  const maxAge = 365 * 24 * 60 * 60;

  document.cookie = `NEXT_LOCALE=${locale}; path=/${domainPart}; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = `NS_LOCALE=${locale}; path=/${domainPart}; max-age=${maxAge}; SameSite=Lax`;

  try {
    localStorage.setItem('ghost_site_lang', locale);
  } catch {}

  const isEn = locale === 'en';
  document.documentElement.lang = isEn ? 'en' : 'ar';
  document.documentElement.dir = LOCALES_CONFIG[locale].dir;
  document.documentElement.classList.remove('nutridigi-ar', 'nutridigi-en');
  document.documentElement.classList.add(`nutridigi-${isEn ? 'en' : 'ar'}`);
}

export const LocaleProvider: React.FC<{
  children: React.ReactNode;
  initialLocale?: SupportedLocale;
}> = ({ children, initialLocale = 'eg' }) => {
  const [locale, setLocaleState] = useState<SupportedLocale>(initialLocale);

  const applyLocale = useCallback((newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
    persistLocale(newLocale);
  }, []);

  useEffect(() => {
    const clientLocale = detectInitialLocale();
    if (clientLocale && clientLocale !== locale) {
      queueMicrotask(() => {
        applyLocale(clientLocale);
      });
    } else {
      persistLocale(locale);
    }
  }, [applyLocale, locale]);

  const config = LOCALES_CONFIG[locale];
  const t = getPortalTranslations(locale);

  const formatPrice = useCallback(
    (amount: number) => {
      if (config.dir === 'rtl') {
        return `${amount.toLocaleString()} ${config.currencySymbol}`;
      }
      return `${config.currencySymbol}${amount.toLocaleString()}`;
    },
    [config]
  );

  return (
    <LocaleContext.Provider value={{ locale, config, t, setLocale: applyLocale, formatPrice }}>
      {children}
    </LocaleContext.Provider>
  );
};

export const useLocale = () => {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
};


export const useSafeLocale = () => {
  const context = useContext(LocaleContext);
  if (!context) {
    const fallbackT = getPortalTranslations('ar');
    return {
      locale: 'ar' as SupportedLocale,
      config: LOCALES_CONFIG.ar,
      t: fallbackT,
      setLocale: () => {},
      formatPrice: (amount: number) => String(amount) + ' ' + LOCALES_CONFIG.ar.currencySymbol,
    };
  }
  return context;
};
