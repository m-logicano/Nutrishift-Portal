import React from 'react';
import { clinicalActionRulesRepository } from '@/modules/clinical-actions/infrastructure/clinical-action-rules.repo';
import { ClinicalActionsView } from './views/ClinicalActionsView';

export const dynamic = 'force-dynamic';

export default async function ClinicalActionsSettingsPage() {
  const rules = await clinicalActionRulesRepository.listAll();
  return <ClinicalActionsView initialRules={rules} />;
}
