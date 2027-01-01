'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { FinancialPaymentStatus } from '@/modules/billing/types';
import type { AdminUiLocale } from '@/config/locale';
import { resolveAppointmentPaymentStatusPresentation } from '@/config/appointment-billing-ui';

export interface AppointmentPaymentStatusBadgeProps {
  readonly status?: FinancialPaymentStatus;
  readonly locale?: AdminUiLocale;
  /** Compact mode uses shortLabel (e.g. table rows); full mode uses label (e.g. modal headers). */
  readonly variant?: 'compact' | 'full';
  /** Optional text override (e.g. appending partial paid amount). */
  readonly labelOverride?: string;
  readonly onClick?: () => void;
  readonly title?: string;
  readonly className?: string;
}

/**
 * Canonical payment status badge for appointment tables, calendars, and modals.
 * Backed by `resolveAppointmentPaymentStatusPresentation` so all 7 FinancialPaymentStatus
 * states render consistently with zero missing branches.
 */
export function AppointmentPaymentStatusBadge({
  status,
  locale = 'ar',
  variant = 'full',
  labelOverride,
  onClick,
  title,
  className,
}: AppointmentPaymentStatusBadgeProps): React.ReactElement {
  const presentation = resolveAppointmentPaymentStatusPresentation(status, locale);
  const text = labelOverride ?? (variant === 'compact' ? presentation.shortLabel : presentation.label);

  return (
    <Badge
      variant="outline"
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
      title={title}
      className={cn(
        'font-mono text-xs font-bold px-2.5 py-0.5',
        presentation.badgeClass,
        status === 'Under Review' && 'animate-pulse',
        onClick && 'cursor-pointer transition-transform hover:scale-105',
        className
      )}
    >
      {text}
    </Badge>
  );
}
