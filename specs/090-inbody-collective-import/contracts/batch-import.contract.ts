import { z } from 'zod';
import { BatchImportInBodyInputSchema } from '../data-model';

export { BatchImportInBodyInputSchema };

/**
 * Mutation contracts for Server Actions in src/actions/inbody-capture.ts
 */
export const BatchImportResultSchema = z.object({
  success: z.boolean(),
  patientId: z.string(),
  importedCount: z.number().int().nonnegative(),
  assessmentIds: z.array(z.string().uuid()),
  vitalsSyncStatus: z.enum(['synced', 'skipped', 'failed']),
  vitalsError: z.string().optional(),
  error: z.string().optional(),
});
export type BatchImportResult = z.infer<typeof BatchImportResultSchema>;

export const PinPatientInBodyInputSchema = z.object({
  patientId: z.string().min(1),
  assessmentId: z.string().uuid(),
});
export type PinPatientInBodyInput = z.infer<typeof PinPatientInBodyInputSchema>;

export const PinPatientInBodyResultSchema = z.object({
  success: z.boolean(),
  patientId: z.string(),
  assessmentId: z.string().uuid().nullable(),
  isPinned: z.boolean(),
  error: z.string().optional(),
});
export type PinPatientInBodyResult = z.infer<typeof PinPatientInBodyResultSchema>;
