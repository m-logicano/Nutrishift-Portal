import React from 'react';
import { headers } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { getConversationsAction } from '@/actions/communications';
import { DoctorPatientChatView } from '@/views/communications/DoctorPatientChatView';
import { tenantResolverService } from '@/modules/tenants/application/tenant-resolver.service';

export const dynamic = 'force-dynamic';

export default async function AdminChatPage() {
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

  const initialConversations = await getConversationsAction(tenantId);

  return (
    <div className="p-2 sm:p-4 h-[calc(100vh-8rem)]">
      <DoctorPatientChatView tenantId={tenantId} initialConversations={initialConversations} />
    </div>
  );
}
