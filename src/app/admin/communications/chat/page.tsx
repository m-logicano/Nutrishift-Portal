import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { listChatConversations } from '@/modules/communications/application/chat-thread.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { DoctorPatientChatView } from '@/views/communications/DoctorPatientChatView';

export const dynamic = 'force-dynamic';

export default async function AdminChatPage() {
  await requireStaff();
  await requirePermission('clinical:communications:read');
  const tenantId = getRequiredDefaultTenantId();

  const [{ locale }, initialConversations, templates] = await Promise.all([
    resolveAdminLocale(),
    listChatConversations(tenantId),
    messageTemplateService
      .listTemplates(tenantId, {
        activeOnly: true,
        direction: 'outbound_clinic_to_patient',
      })
      .catch(() => []),
  ]);

  return (
    <div className="p-2 sm:p-4 h-[calc(100vh-8rem)]">
      <DoctorPatientChatView
        tenantId={tenantId}
        initialConversations={initialConversations}
        templates={templates}
        locale={locale}
      />
    </div>
  );
}
