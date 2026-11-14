import React from 'react';
import { Badge } from '@/components/ui/badge';
import { ReferralScope } from '@/modules/referrals/domain/referral-enums';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';

interface ReferralScopeBadgeProps {
  scope: ReferralScope;
  className?: string;
}

export function ReferralScopeBadge({ scope, className = '' }: ReferralScopeBadgeProps) {
  const label = REFERRALS_COPY_AR.scopes[scope] || scope;

  switch (scope) {
    case ReferralScope.THIS_TENANT:
      return (
        <Badge variant="outline" className={`border-emerald-500 bg-emerald-50 text-emerald-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralScope.INTERNAL_NETWORK:
      return (
        <Badge variant="outline" className={`border-blue-500 bg-blue-50 text-blue-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralScope.CONTRACTED:
      return (
        <Badge variant="outline" className={`border-purple-500 bg-purple-50 text-purple-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralScope.KNOWN_EXTERNAL:
      return (
        <Badge variant="outline" className={`border-amber-500 bg-amber-50 text-amber-800 ${className}`}>
          {label}
        </Badge>
      );
    case ReferralScope.EXTERNAL:
    default:
      return (
        <Badge variant="outline" className={`border-slate-400 bg-slate-50 text-slate-700 ${className}`}>
          {label}
        </Badge>
      );
  }
}
