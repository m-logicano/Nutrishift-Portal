import { z } from 'zod';
import { PatientDocSchema } from '@/lib/erpnext/types';

/**
 * Shared boundary schema for GET /api/admin/patients/search responses.
 */
export const PatientSearchResponseSchema = z.object({
  patients: z.array(PatientDocSchema),
});

export type PatientSearchResponse = z.infer<typeof PatientSearchResponseSchema>;
