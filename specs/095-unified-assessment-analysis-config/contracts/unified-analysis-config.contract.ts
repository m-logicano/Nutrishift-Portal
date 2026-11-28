/**
 * Feature 095 Contract: Unified Schema-Driven Analysis Config & Defect Validation
 */
import { z } from 'zod';
import type { SectionAiAnalysisEntry } from '@/modules/assessments/domain/assessment.types';

export const ANALYSIS_STRUCTURE_BUCKETS = ['pros', 'cons', 'suggestedActions'] as const;

export const AnalysisTelemetryBannerSchema = z.enum(['none', 'food_recall_macros']);
export type AnalysisTelemetryBanner = z.infer<typeof AnalysisTelemetryBannerSchema>;

export const FormAnalysisConfigSchema = z
  .object({
    schemaVersion: z.string().min(1).default('clinical_analysis_v2'),
    webhookPath: z.string().min(1).optional(),
    webhookUrl: z.string().url().optional(),
    telemetryBanner: AnalysisTelemetryBannerSchema.default('none'),
    strictValidation: z.boolean().default(true),
    outputStructure: z.array(z.enum(ANALYSIS_STRUCTURE_BUCKETS)).default([...ANALYSIS_STRUCTURE_BUCKETS]),
  })
  .refine((cfg) => Boolean(cfg.webhookUrl || cfg.webhookPath), {
    message: 'analysisConfig requires either webhookPath or webhookUrl',
  });

export type FormAnalysisConfig = z.infer<typeof FormAnalysisConfigSchema>;

export const AnalysisValidationDefectCodeSchema = z.enum([
  'MISSING_SECTION',
  'UNKNOWN_SECTION',
  'INVALID_FIELD_REF',
]);

export const AnalysisValidationDefectSchema = z.object({
  code: AnalysisValidationDefectCodeSchema,
  sectionId: z.string().min(1),
  fieldId: z.string().optional(),
  message: z.string().min(1),
});

export type AnalysisValidationDefect = z.infer<typeof AnalysisValidationDefectSchema>;

export interface ValidateSectionAiResult {
  readonly sanitizedSections: Record<string, SectionAiAnalysisEntry>;
  readonly defects: readonly AnalysisValidationDefect[];
}
