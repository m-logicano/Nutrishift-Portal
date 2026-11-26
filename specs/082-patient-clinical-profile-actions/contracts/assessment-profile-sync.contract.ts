import { z } from 'zod';

export const ProfileFieldDiffItemSchema = z.object({
  fieldKey: z.string(),
  labelAr: z.string(),
  labelEn: z.string(),
  currentValue: z.unknown().nullable(),
  proposedValue: z.unknown().nullable(),
  hasChanged: z.boolean(),
  section: z.string(),
});

export type ProfileFieldDiffItem = z.infer<typeof ProfileFieldDiffItemSchema>;

export const AssessmentProfileDiffPreviewSchema = z.object({
  assessmentId: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  diffs: z.array(ProfileFieldDiffItemSchema),
  totalChangedFields: z.number().int().nonnegative(),
});

export type AssessmentProfileDiffPreview = z.infer<typeof AssessmentProfileDiffPreviewSchema>;

export const ApproveAndSyncAssessmentInputSchema = z.object({
  assessmentId: z.string().min(1),
  patientId: z.string().min(1),
  expectedVersion: z.number().int().positive(),
  staffNotes: z.string().max(4000).optional(),
  overrideFields: z.record(z.string(), z.unknown()).optional(),
});

export type ApproveAndSyncAssessmentInput = z.infer<typeof ApproveAndSyncAssessmentInputSchema>;

export const ApproveAndSyncAssessmentResultSchema = z.object({
  success: z.boolean(),
  assessmentId: z.string(),
  patientId: z.string(),
  syncedFieldsCount: z.number(),
  error: z.string().optional(),
});

export type ApproveAndSyncAssessmentResult = z.infer<typeof ApproveAndSyncAssessmentResultSchema>;
