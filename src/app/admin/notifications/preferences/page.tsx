import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { NotificationPreferencesView } from '@/views/notifications/NotificationPreferencesView';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationPreferencesPage() {
  const staff = await requireStaff();
  const userId = staff.userId || staff.email || 'admin';

  return (
    <div className="w-full max-w-4xl mx-auto py-2">
      <NotificationPreferencesView userId={userId} />
    </div>
  );
}
