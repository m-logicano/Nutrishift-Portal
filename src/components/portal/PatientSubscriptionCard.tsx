'use client';

import React from 'react';
import { MessageCircle, ArrowUpRight, Bot, Stethoscope, RefreshCw } from 'lucide-react';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { SubscriptionCountdownPill } from '@/components/subscriptions/SubscriptionCountdownPill';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTIONS_COPY_EN } from '@/copy/subscriptions.en';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';
import type { SubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription.types';

interface PatientSubscriptionCardProps {
  telemetry: SubscriptionTelemetry;
  locale?: 'ar' | 'en';
  className?: string;
  onRenewClick?: () => void;
}

export function PatientSubscriptionCard({
  telemetry,
  locale = 'ar',
  className = '',
}: PatientSubscriptionCardProps) {
  const isAr = locale === 'ar';
  const copy = isAr ? SUBSCRIPTIONS_COPY_AR.telemetry : SUBSCRIPTIONS_COPY_EN.telemetry;

  const aiPercent = Math.min(
    100,
    Math.round((telemetry.dailyAiTokensUsed / (telemetry.dailyAiTokensTotal || 1)) * 100)
  );

  const websitePackagesUrl = `${SUBSCRIPTION_CONFIG.businessWebsiteUrl}${SUBSCRIPTION_CONFIG.packagesPath}?utm_source=portal&utm_medium=subscription_card`;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-sm space-y-5 text-right ${className}`}
    >
      {/* Top Header: Badge & Expiration Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <SubscriptionStatusBadge
            tier={telemetry.tier}
            status={telemetry.status}
            daysRemaining={telemetry.daysRemaining}
            isExpiringSoon={telemetry.isExpiringSoon}
            locale={locale}
            size="md"
          />
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">
              {isAr ? telemetry.tierNameAr : telemetry.tierNameEn}
            </h3>
          </div>
        </div>

        <SubscriptionCountdownPill
          daysRemaining={telemetry.daysRemaining}
          status={telemetry.status}
          locale={locale}
        />
      </div>

      {/* Usage Telemetry Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
        {/* Daily AI Token Meter */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-teal-600" />
              <span>{copy.aiTokensMeter}</span>
            </span>
            <span className="font-bold text-slate-800">
              {telemetry.dailyAiTokensUsed} / {telemetry.dailyAiTokensTotal}
            </span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
            <div
              className={`h-2 rounded-full transition-all duration-500 ${
                aiPercent > 85 ? 'bg-amber-500' : 'bg-teal-600'
              }`}
              style={{ width: `${aiPercent}%` }}
            />
          </div>
          <span className="text-[11px] text-slate-400 block">{copy.aiTokensUnit}</span>
        </div>

        {/* Consultations Quota */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <Stethoscope className="w-4 h-4 text-emerald-600" />
            <span>{copy.consultationsMeter}</span>
          </span>
          <div className="text-lg font-black text-slate-900">
            {telemetry.monthlyConsultationsTotal > 0
              ? `${telemetry.monthlyConsultationsUsed} / ${telemetry.monthlyConsultationsTotal}`
              : (isAr ? 'حسب الحجز الفردي' : 'Per booking')}
          </div>
          <span className="text-[11px] text-slate-400 block">{copy.consultationsUnit}</span>
        </div>

        {/* Care Response SLA */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1.5 sm:col-span-2 lg:col-span-1">
          <span className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <MessageCircle className="w-4 h-4 text-indigo-600" />
            <span>{copy.slaResponse}</span>
          </span>
          <div className="text-xs font-bold text-slate-800 leading-relaxed pt-0.5">
            {copy.slaHours(telemetry.whatsappSlaHours)}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <a
          href={websitePackagesUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 hover:text-teal-950 transition-colors"
        >
          <span>{copy.viewAllPackages}</span>
          <ArrowUpRight className="w-3.5 h-3.5 rtl:rotate-180" />
        </a>

        <div className="flex items-center gap-2">
          {telemetry.status === 'expiring_soon' || telemetry.status === 'expired' ? (
            <a
              href={websitePackagesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs bg-amber-500 hover:bg-amber-600 text-slate-950 transition-all shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{copy.renewBtn}</span>
            </a>
          ) : (
            <a
              href={websitePackagesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs bg-slate-900 hover:bg-slate-800 text-white transition-all shadow-xs"
            >
              <span>{copy.upgradeBtn}</span>
              <ArrowUpRight className="w-3.5 h-3.5 rtl:rotate-180" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
