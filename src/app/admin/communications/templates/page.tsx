import React from 'react';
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
import { MessageTemplatesCatalogView } from '@/views/communications/MessageTemplatesCatalogView';

export const dynamic = 'force-dynamic';

export default async function AdminMessageTemplatesPage() {
  ensureTemplateUsageProvidersBootstrapped();
  const staff = await requireStaff();
  await requirePermission('clinical:communications:read');
  const tenantId = getRequiredDefaultTenantId();

  const [{ locale }, effectivePerms, templates] = await Promise.all([
    resolveAdminLocale(),
    resolveEffectivePermissions(staff.userId, staff.staffRole, false, staff.email),
    messageTemplateService.listTemplates(tenantId),
  ]);

  const usageCounts: Record<string, number> = {};
  await Promise.all(
    templates.map(async (tpl) => {
      try {
        const usage = await messageTemplateAdminService.getUsageSummary(tenantId, tpl.id);
        usageCounts[tpl.id] = usage.references.length;
      } catch {
        usageCounts[tpl.id] = tpl.isSystem ? 1 : 0;
      }
    })
  );

  const canManage = effectivePerms.permissions.includes('admin:communications:templates_manage');

  return (
    <MessageTemplatesCatalogView
      initialTemplates={templates}
      usageCounts={usageCounts}
      canManage={canManage}
      locale={locale}
    />
  );
}
