import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { PendingPaymentsQueueView } from '@/components/admin/subscriptions/PendingPaymentsQueueView';

export const metadata = {
  title: 'طلبات الاشتراكات المعلقة | إدارة نيوتري شيفت',
};

export default async function PendingSubscriptionsPage() {
  await requireStaff('admin', 'receptionist');

  return <PendingPaymentsQueueView />;
}
