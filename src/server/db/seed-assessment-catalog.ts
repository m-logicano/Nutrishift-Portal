import { assessmentSettingsService } from '@/modules/assessments/application/assessment-settings.service';

export interface SeedAssessmentCatalogResult {
  formsSeeded: number;
  rulesSeeded: number;
}

/**
 * Idempotently seeds default assessment forms and assignment rules using INSERT IGNORE.
 */
export async function seedAssessmentCatalog(): Promise<SeedAssessmentCatalogResult> {
  return assessmentSettingsService.seedPlatformDefaults();
}
