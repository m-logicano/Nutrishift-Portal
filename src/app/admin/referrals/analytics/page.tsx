import React from 'react';
import { getReferralMetricsAction } from '@/modules/referrals/application/get-referral-metrics.action';
import { ReferralAnalyticsView } from './views/ReferralAnalyticsView';

export const dynamic = 'force-dynamic';

export default async function ReferralAnalyticsPage() {
  const result = await getReferralMetricsAction();
  const metrics = result.success && result.metrics ? result.metrics : {
    totalOutbound: 0,
    totalInbound: 0,
    pendingTriage: 0,
    accepted: 0,
    closedLoop: 0,
    slaBreaches: 0,
    averageTurnaroundHours: 0,
  };

  return <ReferralAnalyticsView metrics={metrics} />;
}
