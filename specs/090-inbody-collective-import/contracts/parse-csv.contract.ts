import { z } from 'zod';
import { CandidateScanSchema } from '../data-model';

/**
 * Contract for POST /api/admin/inbody/parse-csv
 * Rule 15 compliant Route Handler (read-only query from file).
 */
export const ParseCollectiveCsvResponseSchema = z.object({
  success: z.boolean(),
  deviceModel: z.string(),
  totalRows: z.number().int().nonnegative(),
  newScansCount: z.number().int().nonnegative(),
  duplicateCount: z.number().int().nonnegative(),
  scans: z.array(CandidateScanSchema),
  error: z.string().optional(),
});
export type ParseCollectiveCsvResponse = z.infer<typeof ParseCollectiveCsvResponseSchema>;
