import { ASSESSMENT_CONFIG, type ANALYSIS_STRUCTURE_BUCKETS } from '@/config/assessments';
import type {
  FormAnalysisConfig,
  FormAnalysisUiPanels,
} from '../domain/assessment.types';

export type AnalysisOutputBucket = (typeof ANALYSIS_STRUCTURE_BUCKETS)[number];

export interface ResolvedAnalysisUiConfig {
  readonly telemetryBanner: 'none' | 'food_recall_macros';
  readonly outputStructure: readonly AnalysisOutputBucket[];
  readonly panels: FormAnalysisUiPanels;
}

/**
 * Resolves runtime UI display settings from the DB `formSchema.analysisConfig`.
 * Centralizes defaults so UI views never hardcode form-specific rules.
 */
export function resolveAnalysisUiConfig(
  analysisConfig?: FormAnalysisConfig | null
): ResolvedAnalysisUiConfig {
  const defaultPanels = ASSESSMENT_CONFIG.aiWebhook.defaultPanels;
  const outputStructure =
    analysisConfig?.outputStructure && analysisConfig.outputStructure.length > 0
      ? analysisConfig.outputStructure
      : ASSESSMENT_CONFIG.aiWebhook.defaultOutputStructure;

  return {
    telemetryBanner: analysisConfig?.telemetryBanner ?? 'none',
    outputStructure,
    panels: {
      showOverallTriage:
        analysisConfig?.uiPanels?.showOverallTriage ?? defaultPanels.showOverallTriage,
      showPriorityActions:
        analysisConfig?.uiPanels?.showPriorityActions ?? defaultPanels.showPriorityActions,
      showClinicalDataQuality:
        analysisConfig?.uiPanels?.showClinicalDataQuality ?? defaultPanels.showClinicalDataQuality,
      showCalculatedMetrics:
        analysisConfig?.uiPanels?.showCalculatedMetrics ?? defaultPanels.showCalculatedMetrics,
      showSectionSummary:
        analysisConfig?.uiPanels?.showSectionSummary ?? defaultPanels.showSectionSummary,
    },
  };
}
