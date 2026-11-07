import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getInAppFeedAction } from '@/actions/notifications';
import { NotificationsInboxView } from '@/views/notifications/NotificationsInboxView';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationsPage() {
  const staff = await requireStaff();
  const userId = staff.userId || staff.email || 'admin';

  const feed = await getInAppFeedAction(userId, { limit: 50 });

  return (
    <div className="w-full max-w-5xl mx-auto py-2">
      <NotificationsInboxView
        userId={userId}
        initialNotifications={feed.notifications}
        initialUnreadCount={feed.unreadCount}
      />
    </div>
  );
}
