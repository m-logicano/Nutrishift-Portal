import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { PendingPaymentsQueueView } from '@/components/admin/subscriptions/PendingPaymentsQueueView';

export const metadata = {
  title: 'طلبات الاشتراكات المعلقة | إدارة نيوتري شيفت',
};

export default async function PendingSubscriptionsPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);

  return <PendingPaymentsQueueView />;
}
