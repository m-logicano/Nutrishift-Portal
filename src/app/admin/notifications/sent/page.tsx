import React from 'react';
import { headers } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { listBroadcastsAction } from '@/actions/notifications';
import { NotificationSentLedgerView } from '@/views/notifications/NotificationSentLedgerView';
import { tenantResolverService } from '@/modules/tenants/application/tenant-resolver.service';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationSentPage() {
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

  const broadcasts = await listBroadcastsAction(tenantId);

  return (
    <div className="w-full max-w-5xl mx-auto py-2">
      <NotificationSentLedgerView initialBroadcasts={broadcasts} />
    </div>
  );
}
