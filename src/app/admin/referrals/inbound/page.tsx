import React from 'react';
import { getInboundReferralsAction } from '@/modules/referrals/application/get-inbound-referrals.action';
import { InboundTriageWorkbenchView } from './views/InboundTriageWorkbenchView';

export const dynamic = 'force-dynamic';

export default async function InboundReferralsPage() {
  const result = await getInboundReferralsAction({ limit: 50 });
  const referrals = result.success && result.data ? result.data.items : [];
  const total = result.success && result.data ? result.data.total : 0;

  return <InboundTriageWorkbenchView initialReferrals={referrals} total={total} />;
}
