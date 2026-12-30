'use client';

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  CircleDashed,
  Hand,
} from 'lucide-react';
import type { RecommendationDispatchStatus } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NOTIFICATIONS_COPY_EN } from '@/copy/notifications.en';
import { cn } from '@/lib/utils';

export type MessageDeliveryStatus = RecommendationDispatchStatus;

const STATUS_BADGE_CLASSES: Readonly<Record<MessageDeliveryStatus, string>> = {
  not_sent: 'bg-slate-100 text-slate-600 border-slate-200',
  queued: 'bg-amber-50 text-amber-800 border-amber-200',
  dispatched: 'bg-teal-50 text-teal-800 border-teal-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  read: 'bg-sky-50 text-sky-800 border-sky-200',
  failed: 'bg-rose-50 text-rose-800 border-rose-200',
  bounced: 'bg-rose-50 text-rose-800 border-rose-200',
  manual: 'bg-emerald-50 text-[#1C3B2B] border-[#1C3B2B]/25',
};

export interface DeliveryStatusIconProps {
  readonly status: MessageDeliveryStatus;
  readonly className?: string;
}

export function DeliveryStatusIcon({
  status,
  className = 'h-3 w-3 shrink-0',
}: DeliveryStatusIconProps): React.ReactElement {
  switch (status) {
    case 'read':
      return <CheckCheck className={cn(className, 'text-sky-600')} />;
    case 'delivered':
      return <CheckCheck className={cn(className, 'text-emerald-600')} />;
    case 'dispatched':
      return <Check className={cn(className, 'text-teal-600')} />;
    case 'manual':
      return <Hand className={cn(className, 'text-[#1C3B2B]')} />;
    case 'queued':
      return <Clock className={cn(className, 'text-amber-600')} />;
    case 'failed':
    case 'bounced':
      return <AlertCircle className={cn(className, 'text-rose-600')} />;
    case 'not_sent':
    default:
      return <CircleDashed className={cn(className, 'text-slate-400')} />;
  }
}

export interface MessageDeliveryStatusBadgeProps {
  readonly status: MessageDeliveryStatus;
  readonly isOutdated?: boolean;
  readonly channelLabel?: string | null;
  readonly size?: 'xs' | 'sm';
  readonly locale?: AdminUiLocale;
  readonly title?: string;
  readonly className?: string;
}

/**
 * Canonical Communication Center delivery status badge shared across
 * Assessment Detail, Patient Assessment Cards/Ledger, Queues, and Timelines.
 */
export function MessageDeliveryStatusBadge({
  status,
  isOutdated = false,
  channelLabel,
  size = 'sm',
  locale = 'ar',
  title,
  className,
}: MessageDeliveryStatusBadgeProps): React.ReactElement {
  const copy = locale === 'en' ? NOTIFICATIONS_COPY_EN.deliveryStatus : NOTIFICATIONS_COPY_AR.deliveryStatus;
  const label = copy[status];
  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] gap-1'
      : 'px-2.5 py-0.5 text-[11px] gap-1.5';

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      <span
        title={title ?? label}
        className={cn(
          'inline-flex items-center rounded-full border font-bold whitespace-nowrap',
          sizeClass,
          STATUS_BADGE_CLASSES[status]
        )}
      >
        <DeliveryStatusIcon
          status={status}
          className={size === 'xs' ? 'h-2.5 w-2.5 shrink-0' : 'h-3 w-3 shrink-0'}
        />
        <span>{label}</span>
        {channelLabel ? <span className="opacity-75">• {channelLabel}</span> : null}
      </span>

      {isOutdated && (
        <span
          title={copy.outdated}
          className={cn(
            'inline-flex items-center rounded-full border border-amber-300 bg-amber-50 text-amber-900 font-bold whitespace-nowrap',
            sizeClass
          )}
        >
          <AlertTriangle className={size === 'xs' ? 'h-2.5 w-2.5 shrink-0 text-amber-700' : 'h-3 w-3 shrink-0 text-amber-700'} />
          <span>{size === 'xs' ? copy.outdatedShort : copy.outdated}</span>
        </span>
      )}
    </span>
  );
}
