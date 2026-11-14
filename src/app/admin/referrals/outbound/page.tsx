import React from 'react';
import { getOutboundReferralsAction } from '@/modules/referrals/application/get-outbound-referrals.action';
import { OutboundReferralsLedgerView } from './views/OutboundReferralsLedgerView';

export const dynamic = 'force-dynamic';

export default async function OutboundReferralsPage() {
  const result = await getOutboundReferralsAction({ limit: 50 });
  const referrals = result.success && result.data ? result.data.items : [];
  const total = result.success && result.data ? result.data.total : 0;

  return <OutboundReferralsLedgerView initialReferrals={referrals} total={total} />;
}
