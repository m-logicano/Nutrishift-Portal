'use client';

import React from 'react';
import { ExternalLink, Sparkles, CheckCircle2 } from 'lucide-react';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTIONS_COPY_EN } from '@/copy/subscriptions.en';

interface MarketingRedirectBannerProps {
  locale?: 'ar' | 'en';
  utmCampaign?: string;
  className?: string;
}

export function MarketingRedirectBanner({
  locale = 'ar',
  utmCampaign = 'packages_decoupling',
  className = '',
}: MarketingRedirectBannerProps) {
  const isAr = locale === 'ar';
  const copy = isAr ? SUBSCRIPTIONS_COPY_AR.marketingBanner : SUBSCRIPTIONS_COPY_EN.marketingBanner;

  const targetUrl = new URL(
    SUBSCRIPTION_CONFIG.packagesPath,
    SUBSCRIPTION_CONFIG.businessWebsiteUrl
  );
  targetUrl.searchParams.set('utm_source', 'nutrishift_portal');
  targetUrl.searchParams.set('utm_medium', 'portal_home_banner');
  targetUrl.searchParams.set('utm_campaign', utmCampaign);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C3B2B] via-[#163023] to-[#0D1F16] text-white p-6 sm:p-10 shadow-xl border border-emerald-800/40 ${className}`}
    >
      {/* Decorative background glow */}
      <div className="absolute -top-24 -left-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-[#C59B48]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-3xl space-y-6">
        <div className="inline-flex items-center gap-2 bg-[#C59B48]/20 border border-[#C59B48]/40 px-3.5 py-1 rounded-full text-xs font-bold text-[#E5C378] shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-[#C59B48]" />
          <span>{copy.badge}</span>
        </div>

        <div className="space-y-2.5">
          <h2
            className="text-2xl sm:text-3xl font-black !text-white tracking-tight leading-snug"
            style={{ color: '#FFFFFF' }}
          >
            {copy.title}
          </h2>
          <p className="text-sm sm:text-base text-emerald-50/90 max-w-2xl leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-emerald-800/40">
          {copy.benefits.map((benefit, idx) => (
            <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-emerald-50 font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#E5C378] shrink-0 mt-0.5" />
              <span>{benefit}</span>
            </div>
          ))}
        </div>

        <div className="pt-2">
          <a
            href={targetUrl.toString()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-gradient-to-r from-[#C59B48] to-[#b3883b] hover:from-[#d4a852] hover:to-[#c59b48] text-slate-950 rounded-2xl font-black text-sm shadow-lg shadow-[#C59B48]/20 transition-all hover:scale-[1.02] active:scale-[0.99]"
          >
            <span>{copy.ctaButton}</span>
            <ExternalLink className="w-4 h-4 rtl:rotate-180" />
          </a>
        </div>
      </div>
    </div>
  );
}
