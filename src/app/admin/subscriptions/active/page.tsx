import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { ActiveSubscriptionsLedgerView } from '@/components/admin/subscriptions/ActiveSubscriptionsLedgerView';

export const metadata = {
  title: 'سجل الاشتراكات الفعالة | إدارة نيوتري شيفت',
};

export default async function ActiveSubscriptionsPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);

  return <ActiveSubscriptionsLedgerView />;
}
