import { z } from 'zod';

/**
 * Validation schema for patient profile link input parameters.
 */
export const PatientProfileLinkPropsSchema = z.object({
  patientId: z.string().min(1, 'patientId is required to construct a valid profile link'),
  patientName: z.string().nullable().optional(),
  className: z.string().optional(),
  showIcon: z.boolean().default(false).optional(),
  target: z.string().default('_blank').optional(),
  rel: z.string().default('noopener noreferrer').optional(),
  stopRowPropagation: z.boolean().default(true).optional(),
  title: z.string().optional(),
});

export type PatientProfileLinkPropsContract = z.infer<typeof PatientProfileLinkPropsSchema>;

/**
 * Pure route builder contract function.
 */
export function buildPatientProfileUrl(patientId: string): string {
  if (!patientId || !patientId.trim()) {
    throw new Error('[PatientProfileLink] patientId cannot be empty or whitespace');
  }
  return `/admin/patients/${encodeURIComponent(patientId.trim())}`;
}
