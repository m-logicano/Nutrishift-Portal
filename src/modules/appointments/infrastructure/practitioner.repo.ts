import { z } from 'zod';
import { cache } from 'react';
import { erpnext } from '@/lib/erpnext/client';
import { ConfigurationError } from '@/lib/errors';

const PractitionerScheduleLinkSchema = z.object({
  schedule: z.string(),
  service_unit: z.string().optional().nullable(),
});

const PractitionerDocSchema = z.object({
  name: z.string(),
  practitioner_name: z.string().optional(),
  department: z.string().optional().nullable(),
  out_patient_consulting_charge: z.number().optional().nullable(),
  practitioner_schedules: z.array(PractitionerScheduleLinkSchema).default([]),
});

export type PractitionerDoc = z.infer<typeof PractitionerDocSchema>;

/**
 * Fetches a Healthcare Practitioner document (includes schedule links and department).
 * Throws ConfigurationError if the practitioner does not exist in ERPNext.
 * Cached per request via React cache().
 */
export const getPractitioner = cache(
  async (practitionerId: string): Promise<PractitionerDoc> => {
    try {
      const doc = await erpnext.get(
        `/api/resource/Healthcare Practitioner/${encodeURIComponent(practitionerId)}`,
        PractitionerDocSchema,
        { revalidate: 3600, tags: [`practitioner-${practitionerId}`] }
      );
      return doc;
    } catch {
      throw new ConfigurationError(
        `Healthcare Practitioner: ${practitionerId}`,
        `Practitioner not found in ERPNext. Verify the ID '${practitionerId}' matches the 'name' field of a Healthcare Practitioner document in ERPNext → Healthcare → Healthcare Practitioner.`
      );
    }
  }
);

/**
 * Returns the service unit for a practitioner's first schedule link (if any).
 * Used to populate the 'service_unit' field on Patient Appointment.
 */
export function resolveServiceUnit(practitioner: PractitionerDoc): string | undefined {
  return practitioner.practitioner_schedules[0]?.service_unit ?? undefined;
}
