import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requireStaff } from '@/lib/auth/guards';
import { resolveEffectivePermissions } from '@/modules/auth/application/permission-engine';
import { messageTemplateRepo } from '@/modules/resources/infrastructure/repos/message-template.repo';
import { MessageTemplatesView } from '@/views/admin/resources/MessageTemplatesView';

export const dynamic = 'force-dynamic';

export default async function AdminMessageTemplatesPage() {
  const tenantId = getRequiredDefaultTenantId();
  const staff = await requireStaff();
  const [locale, effectivePerms, templates] = await Promise.all([
    resolveAdminLocale(),
    resolveEffectivePermissions(staff.userId, staff.staffRole, false, staff.email),
    messageTemplateRepo.list(tenantId),
  ]);
  const canManage = effectivePerms.permissions.includes('catalog:resources:manage');

  return (
    <MessageTemplatesView
      initialTemplates={templates}
      canManage={canManage}
      locale={locale.locale}
    />
  );
}
