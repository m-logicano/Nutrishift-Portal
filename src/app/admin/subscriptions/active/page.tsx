import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { ActiveSubscriptionsLedgerView } from '@/components/admin/subscriptions/ActiveSubscriptionsLedgerView';

export const metadata = {
  title: 'سجل الاشتراكات الفعالة | إدارة نيوتري شيفت',
};

export default async function ActiveSubscriptionsPage() {
  await requireStaff('admin', 'receptionist');

  return <ActiveSubscriptionsLedgerView />;
}
