import React from 'react';
import { Badge } from '@/components/ui/badge';
import { UrgencyLevel } from '@/modules/referrals/domain/referral-enums';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';

interface UrgencyBadgeProps {
  urgency: UrgencyLevel;
  className?: string;
}

export function UrgencyBadge({ urgency, className = '' }: UrgencyBadgeProps) {
  const label = REFERRALS_COPY_AR.urgencies[urgency] || urgency;

  switch (urgency) {
    case UrgencyLevel.EMERGENCY:
      return (
        <Badge variant="outline" className={`border-rose-600 bg-rose-100 text-rose-900 font-bold animate-pulse ${className}`}>
          ⚡ {label}
        </Badge>
      );
    case UrgencyLevel.URGENT:
      return (
        <Badge variant="outline" className={`border-amber-600 bg-amber-50 text-amber-900 font-semibold ${className}`}>
          ⚠️ {label}
        </Badge>
      );
    case UrgencyLevel.ROUTINE:
    default:
      return (
        <Badge variant="outline" className={`border-emerald-500 bg-emerald-50 text-emerald-800 ${className}`}>
          ✓ {label}
        </Badge>
      );
  }
}
