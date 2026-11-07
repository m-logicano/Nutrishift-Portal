import React from 'react';
import { headers } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { NotificationBroadcastView } from '@/views/notifications/NotificationBroadcastView';
import { tenantResolverService } from '@/modules/tenants/application/tenant-resolver.service';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationBroadcastPage() {
  const staff = await requireStaff();
  const reqHeaders = await headers();
  let tenantId = (staff as unknown as { tenantId?: string })?.tenantId;
  if (!tenantId) {
    try {
      const resolved = await tenantResolverService.resolveFromRequest(reqHeaders);
      tenantId = resolved.tenantId;
    } catch {
      tenantId = 'nutrishift';
    }
  }
  const senderUserId = staff.userId || staff.email || 'admin';

  return (
    <div className="w-full max-w-5xl mx-auto py-2">
      <NotificationBroadcastView tenantId={tenantId} senderUserId={senderUserId} />
    </div>
  );
}
