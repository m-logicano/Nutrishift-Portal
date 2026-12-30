import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { assessmentSettingsService } from '@/modules/assessments/application/assessment-settings.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { FormsCatalogView } from './views/FormsCatalogView';

export const dynamic = 'force-dynamic';

export default async function AssessmentFormsSettingsPage() {
  const tenantId = getRequiredDefaultTenantId();
  const [{ locale }, forms, assessmentTemplates] = await Promise.all([
    resolveAdminLocale(),
    assessmentSettingsService.listForms(),
    messageTemplateService
      .listTemplates(tenantId, {
        activeOnly: true,
        ownerModule: 'assessments',
      })
      .catch(() => []),
  ]);

  return (
    <FormsCatalogView
      initialForms={forms}
      assessmentTemplates={assessmentTemplates}
      locale={locale}
    />
  );
}
