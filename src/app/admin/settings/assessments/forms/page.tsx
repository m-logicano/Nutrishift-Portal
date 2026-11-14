import React from 'react';
import { assessmentSettingsService } from '@/modules/assessments/application/assessment-settings.service';
import { FormsCatalogView } from './views/FormsCatalogView';

export const dynamic = 'force-dynamic';

export default async function AssessmentFormsSettingsPage() {
  const forms = await assessmentSettingsService.listForms();

  return <FormsCatalogView initialForms={forms} />;
}
