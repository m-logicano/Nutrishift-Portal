import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getPendingManualPaymentRequests } from '@/modules/subscriptions/infrastructure/redis-subscription.repo';
import { SubscriptionsLayoutClient } from '@/components/admin/subscriptions/SubscriptionsLayoutClient';

export interface SubscriptionsLayoutProps {
  children: React.ReactNode;
}

export default async function SubscriptionsLayout({ children }: SubscriptionsLayoutProps) {
  await requireStaff('admin', 'receptionist');

  let pendingCount = 0;
  try {
    const queue = await getPendingManualPaymentRequests();
    pendingCount = queue.length;
  } catch (err) {
    console.warn('[SubscriptionsLayout] Could not fetch pending count:', err);
  }

  return (
    <SubscriptionsLayoutClient pendingCount={pendingCount}>
      {children}
    </SubscriptionsLayoutClient>
  );
}
