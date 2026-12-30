import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { MessageTemplateStudioView } from '@/views/communications/MessageTemplateStudioView';

export const dynamic = 'force-dynamic';

export default async function NewMessageTemplatePage() {
  await requireStaff();
  await requirePermission('admin:communications:templates_manage');
  const { locale } = await resolveAdminLocale();

  return (
    <MessageTemplateStudioView
      existingTemplate={null}
      initialRevisions={[]}
      initialUsage={null}
      canManage
      locale={locale}
    />
  );
}
