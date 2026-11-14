import React from 'react';
import { assessmentSettingsService } from '@/modules/assessments/application/assessment-settings.service';
import { AssignmentRulesView } from './views/AssignmentRulesView';

export const dynamic = 'force-dynamic';

export default async function AssessmentRulesSettingsPage() {
  const [rules, forms] = await Promise.all([
    assessmentSettingsService.listRules(),
    assessmentSettingsService.listForms(),
  ]);

  return <AssignmentRulesView initialRules={rules} availableForms={forms} />;
}
