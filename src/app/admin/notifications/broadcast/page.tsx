import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { NotificationBroadcastView } from '@/views/notifications/NotificationBroadcastView';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationBroadcastPage() {
  const staff = await requireStaff();
  const tenantId = getRequiredDefaultTenantId();
  const senderUserId = staff.userId || staff.email || 'admin';

  const inAppTemplates = await messageTemplateService
    .listTemplates(tenantId, {
      activeOnly: true,
      channel: 'in_app',
      direction: 'outbound_clinic_to_patient',
    })
    .catch(() => []);

  return (
    <div className="w-full max-w-5xl mx-auto py-2">
      <NotificationBroadcastView
        tenantId={tenantId}
        senderUserId={senderUserId}
        templates={inAppTemplates}
      />
    </div>
  );
}
