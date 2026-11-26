'use client';

import React from 'react';
import { Crown, Sparkles, Shield, User } from 'lucide-react';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTIONS_COPY_EN } from '@/copy/subscriptions.en';
import type { PlanTier, SubscriptionStatus } from '@/modules/subscriptions/domain/subscription.types';

interface SubscriptionStatusBadgeProps {
  tier: PlanTier | string;
  status?: SubscriptionStatus;
  daysRemaining?: number;
  isExpiringSoon?: boolean;
  showWarningDot?: boolean;
  locale?: 'ar' | 'en';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function SubscriptionStatusBadge({
  tier,
  status,
  daysRemaining,
  isExpiringSoon,
  showWarningDot = true,
  locale = 'ar',
  size = 'md',
  className = '',
}: SubscriptionStatusBadgeProps) {
  const isAr = locale === 'ar';
  const copy = isAr ? SUBSCRIPTIONS_COPY_AR.tiers : SUBSCRIPTIONS_COPY_EN.tiers;

  const normalizedTier = (typeof tier === 'string' ? tier.toLowerCase() : 'free') as PlanTier;
  const tierInfo = (copy as Record<string, { name: string; badge: string }>)[normalizedTier] || {
    name: tier,
    badge: tier,
  };

  const getTheme = () => {
    switch (normalizedTier) {
      case 'vip':
        return {
          bg: 'bg-amber-50/90 text-amber-900 border-amber-300/80 shadow-2xs',
          icon: <Crown className="w-3.5 h-3.5 text-amber-700" />,
        };
      case 'intensive':
        return {
          bg: 'bg-purple-50 text-purple-800 border-purple-200 shadow-2xs',
          icon: <Sparkles className="w-3.5 h-3.5 text-purple-700" />,
        };
      case 'elite':
        return {
          bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 shadow-2xs',
          icon: <Crown className="w-3.5 h-3.5 text-indigo-700" />,
        };
      case 'starter':
        return {
          bg: 'bg-emerald-50 text-emerald-800 border-emerald-200 shadow-2xs',
          icon: <Shield className="w-3.5 h-3.5 text-emerald-700" />,
        };
      default:
        return {
          bg: 'bg-slate-100 text-slate-700 border-slate-200',
          icon: <User className="w-3.5 h-3.5 text-slate-700" />,
        };
    }
  };

  const theme = getTheme();
  const isExpiring = isExpiringSoon || (daysRemaining !== undefined && daysRemaining >= 0 && daysRemaining <= 7);
  const isExpired = status === 'expired' || (daysRemaining !== undefined && daysRemaining < 0);

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3.5 py-1.5 gap-2 font-bold',
  }[size];

  return (
    <span
      className={`inline-flex items-center font-bold rounded-full border transition-all ${theme.bg} ${sizeClasses} ${className}`}
    >
      {showWarningDot && isExpiring && (
        <span className="relative flex h-2 w-2" title="الاشتراك قريب الانتهاء">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
        </span>
      )}

      {showWarningDot && isExpired && (
        <span className="inline-flex rounded-full h-2 w-2 bg-rose-500" title="الاشتراك منتهي" />
      )}

      {theme.icon}
      <span>{tierInfo.badge}</span>
    </span>
  );
}
