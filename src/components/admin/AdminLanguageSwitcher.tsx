'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Languages, Loader2 } from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { SupportedLocale } from '@/lib/i18n/types';
import { cn } from '@/lib/utils';

interface AdminLanguageSwitcherProps {
  className?: string;
  variant?: 'pill' | 'compact' | 'full';
}

export function AdminLanguageSwitcher({
  className,
  variant = 'pill',
}: AdminLanguageSwitcherProps) {
  const router = useRouter();
  const { locale, setLocale, t } = useSafeLocale();
  const [isPending, startTransition] = useTransition();

  const isEn = locale === 'en';
  const targetLocale: SupportedLocale = isEn ? 'eg' : 'en';

  const handleToggle = () => {
    startTransition(() => {
      // 1. Update Client Locale Context
      setLocale(targetLocale);

      // 2. Persist to Cookies (365 days)
      if (typeof window !== 'undefined') {
        const isProd = window.location.hostname.includes('nutri-shift.com');
        const domainPart = isProd ? '; domain=.nutri-shift.com' : '';
        const maxAge = 365 * 24 * 60 * 60;

        document.cookie = `NEXT_LOCALE=${targetLocale}; path=/${domainPart}; max-age=${maxAge}; SameSite=Lax`;
        document.cookie = `NS_LOCALE=${targetLocale}; path=/${domainPart}; max-age=${maxAge}; SameSite=Lax`;

        try {
          localStorage.setItem('ghost_site_lang', targetLocale);
        } catch {
          // Ignore localStorage errors
        }

        // 3. Synchronize HTML Document Attributes Immediately
        const html = document.documentElement;
        const targetIsEn = targetLocale === 'en';
        html.lang = targetIsEn ? 'en' : 'ar';
        html.dir = targetIsEn ? 'ltr' : 'rtl';
        html.classList.remove('nutridigi-ar', 'nutridigi-en');
        html.classList.add(`nutridigi-${targetIsEn ? 'en' : 'ar'}`);
      }

      // 4. Force Next.js Server Components to re-render layout & server components
      router.refresh();
    });
  };

  const currentLabel = isEn ? t.adminShell.topBar.languageEnglish : t.adminShell.topBar.languageArabic;
  const targetBadge = isEn ? 'عربي' : 'EN';

  if (variant === 'full') {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        title={t.adminShell.topBar.languageToggleAria}
        aria-label={t.adminShell.topBar.languageToggleAria}
        className={cn(
          'w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50/60 hover:border-emerald-300 text-slate-700 transition shadow-2xs font-medium text-xs',
          isPending && 'opacity-70 cursor-wait',
          className
        )}
      >
        <div className="flex items-center gap-2">
          {isPending ? (
            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
          ) : (
            <Languages className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span className="font-semibold text-slate-900">{currentLabel}</span>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase">
          {targetBadge}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      title={t.adminShell.topBar.languageToggleAria}
      aria-label={t.adminShell.topBar.languageToggleAria}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200/90 hover:border-emerald-400 hover:bg-emerald-50/50 text-slate-700 hover:text-emerald-950 transition shadow-2xs text-xs font-semibold cursor-pointer shrink-0',
        isPending && 'opacity-70 cursor-wait',
        className
      )}
    >
      {isPending ? (
        <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
      ) : (
        <Languages className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      )}
      <span className="text-[11px] font-bold">{targetBadge}</span>
    </button>
  );
}
