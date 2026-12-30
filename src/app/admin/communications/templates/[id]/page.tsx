import React from 'react';
import { notFound } from 'next/navigation';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { ensureTemplateUsageProvidersBootstrapped } from '@/lib/bootstrap/register-template-usage-providers';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import {
  requirePermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { messageTemplateAdminService } from '@/modules/communications/application/templates/message-template-admin.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { MessageTemplateStudioView } from '@/views/communications/MessageTemplateStudioView';

export const dynamic = 'force-dynamic';

export default async function MessageTemplateDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  ensureTemplateUsageProvidersBootstrapped();
  const staff = await requireStaff();
  await requirePermission('clinical:communications:read');
  const tenantId = getRequiredDefaultTenantId();
  const { id } = await props.params;

  const [{ locale }, effectivePerms, template] = await Promise.all([
    resolveAdminLocale(),
    resolveEffectivePermissions(staff.userId, staff.staffRole, false, staff.email),
    messageTemplateService.findByIdOrSlug(tenantId, id),
  ]);

  if (!template) {
    notFound();
  }

  const [revisions, usage] = await Promise.all([
    messageTemplateAdminService.listRevisions(tenantId, template.id),
    messageTemplateAdminService.getUsageSummary(tenantId, template.id),
  ]);

  const canManage = effectivePerms.permissions.includes('admin:communications:templates_manage');

  return (
    <MessageTemplateStudioView
      existingTemplate={template}
      initialRevisions={revisions}
      initialUsage={usage}
      canManage={canManage}
      locale={locale}
    />
  );
}
