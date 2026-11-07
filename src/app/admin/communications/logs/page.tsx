import React from 'react';
import { headers } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { listCommunicationLogsAction } from '@/actions/communications';
import { CommunicationLogsView } from '@/views/communications/CommunicationLogsView';
import { tenantResolverService } from '@/modules/tenants/application/tenant-resolver.service';

export const dynamic = 'force-dynamic';

export default async function AdminCommunicationLogsPage() {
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

  const logs = await listCommunicationLogsAction(tenantId);

  return (
    <div className="w-full max-w-6xl mx-auto py-2">
      <CommunicationLogsView initialLogs={logs} />
    </div>
  );
}
