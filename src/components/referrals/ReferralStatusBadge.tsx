import React from 'react';
import { Badge } from '@/components/ui/badge';
import { ReferralStatus } from '@/modules/referrals/domain/referral-enums';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';

interface ReferralStatusBadgeProps {
  status: ReferralStatus;
  className?: string;
}

export function ReferralStatusBadge({ status, className = '' }: ReferralStatusBadgeProps) {
  const label = REFERRALS_COPY_AR.statuses[status] || status;

  switch (status) {
    case ReferralStatus.PENDING:
      return (
        <Badge variant="outline" className={`border-amber-500 bg-amber-50 text-amber-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralStatus.ACCEPTED:
      return (
        <Badge variant="outline" className={`border-blue-500 bg-blue-50 text-blue-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralStatus.SCHEDULED:
      return (
        <Badge variant="outline" className={`border-indigo-500 bg-indigo-50 text-indigo-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralStatus.ATTENDED:
      return (
        <Badge variant="outline" className={`border-teal-500 bg-teal-50 text-teal-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralStatus.CLOSED_LOOP:
      return (
        <Badge variant="outline" className={`border-emerald-600 bg-emerald-50 text-emerald-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralStatus.REJECTED:
      return (
        <Badge variant="outline" className={`border-rose-500 bg-rose-50 text-rose-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralStatus.CANCELLED:
    default:
      return (
        <Badge variant="outline" className={`border-slate-300 bg-slate-100 text-slate-600 ${className}`}>
          {label}
        </Badge>
      );
  }
}
