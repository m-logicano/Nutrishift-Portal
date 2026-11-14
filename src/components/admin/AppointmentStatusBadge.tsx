'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Stethoscope,
  UserX,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { isArabicLocale } from '@/lib/formatters/time';
import { cn } from '@/lib/utils';

type StatusKey = keyof typeof APPOINTMENTS_COPY.ar.directoryStatus;

interface StatusBadgeDescriptor {
  copyKey: StatusKey;
  variant: 'default' | 'secondary' | 'outline';
  className: string;
  icon: LucideIcon;
  iconClassName: string;
}

const STATUS_BADGE_MAP: Readonly<Record<string, StatusBadgeDescriptor>> = {
  'In Examination': {
    copyKey: 'inExamination',
    variant: 'default',
    className: 'bg-blue-600 text-white border-transparent',
    icon: Stethoscope,
    iconClassName: 'text-white',
  },
  'Checked In': {
    copyKey: 'checkedIn',
    variant: 'secondary',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
    icon: Clock,
    iconClassName: 'text-amber-700',
  },
  Scheduled: {
    copyKey: 'scheduled',
    variant: 'outline',
    className: 'bg-slate-50 text-slate-700 border-slate-200',
    icon: Clock,
    iconClassName: 'text-slate-500',
  },
  Open: {
    copyKey: 'scheduled',
    variant: 'outline',
    className: 'bg-slate-50 text-slate-700 border-slate-200',
    icon: Clock,
    iconClassName: 'text-slate-500',
  },
  Closed: {
    copyKey: 'closed',
    variant: 'outline',
    className: 'bg-slate-200/80 text-slate-700 border-slate-300',
    icon: CheckCircle2,
    iconClassName: 'text-slate-500',
  },
  'No-Show': {
    copyKey: 'noShow',
    variant: 'outline',
    className: 'bg-rose-50 text-rose-800 border-rose-300',
    icon: UserX,
    iconClassName: 'text-rose-500',
  },
  Cancelled: {
    copyKey: 'cancelled',
    variant: 'outline',
    className: 'bg-red-50 text-red-700 border-red-300',
    icon: XCircle,
    iconClassName: 'text-red-500',
  },
  Rescheduled: {
    copyKey: 'rescheduled',
    variant: 'outline',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: RotateCcw,
    iconClassName: 'text-indigo-500',
  },
};

export interface AppointmentStatusBadgeProps {
  status: string;
  showIcon?: boolean;
  className?: string;
}

/**
 * Presentational status badge for an appointment across reception views.
 */
export function AppointmentStatusBadge({
  status,
  showIcon = false,
  className,
}: AppointmentStatusBadgeProps) {
  const { locale } = useSafeLocale();
  const labels = (isArabicLocale(locale) ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en)
    .directoryStatus;
  const descriptor = STATUS_BADGE_MAP[status];

  if (!descriptor) {
    return (
      <Badge
        variant="outline"
        className={cn(
          'text-xs font-semibold px-3 py-1 rounded-lg shadow-2xs leading-normal bg-slate-50 text-slate-700 border-slate-200',
          className
        )}
      >
        {status}
      </Badge>
    );
  }

  const Icon = descriptor.icon;
  return (
    <Badge
      variant={descriptor.variant}
      className={cn(
        'text-xs font-semibold px-3 py-1 rounded-lg shadow-2xs leading-normal gap-1.5',
        descriptor.className,
        className
      )}
    >
      {showIcon && <Icon className={cn('w-3.5 h-3.5', descriptor.iconClassName)} />}
      <span>{labels[descriptor.copyKey]}</span>
    </Badge>
  );
}
