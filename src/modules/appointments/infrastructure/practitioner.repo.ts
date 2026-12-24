import { z } from 'zod';
import { cache } from 'react';
import { erpnext } from '@/lib/erpnext/client';
import { ConfigurationError } from '@/lib/errors';
import { PATIENT_EDIT_CONFIG } from '@/config/patient-profile';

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

function normalizePractitionerId(id: string): string {
  return id
    .toLowerCase()
    .replace(/^(doctor|doc|dr)[\s._-]*/i, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Fetches a Healthcare Practitioner document (includes schedule links and department).
 * Supports exact name lookup as well as slug/fuzzy matching (e.g. 'dr-mahmoud-mostafa' -> 'Mahmoud Mostafa').
 * Throws ConfigurationError if the practitioner does not exist in ERPNext.
 * Cached per request via React cache().
 */
export const getPractitioner = cache(
  async (practitionerId: string): Promise<PractitionerDoc> => {
    // 1. Direct exact document name lookup
    try {
      const doc = await erpnext.get(
        `/api/resource/Healthcare Practitioner/${encodeURIComponent(practitionerId)}`,
        PractitionerDocSchema,
        { revalidate: 3600, tags: [`practitioner-${practitionerId}`] }
      );
      return doc;
    } catch {
      // Direct lookup failed; proceed to fallback resolution
    }

    // 2. Fallback: Search all active practitioners in ERPNext by name/slug match
    try {
      const allPractitioners = await erpnext.get<Array<{ name: string; practitioner_name?: string }>>(
        `/api/resource/Healthcare Practitioner?fields=["name","practitioner_name"]`,
        z.array(z.object({ name: z.string(), practitioner_name: z.string().optional() }))
      );

      const targetNorm = normalizePractitionerId(practitionerId);
      const matched = allPractitioners.find((p) => {
        return (
          p.name.toLowerCase() === practitionerId.toLowerCase() ||
          normalizePractitionerId(p.name) === targetNorm ||
          (p.practitioner_name && normalizePractitionerId(p.practitioner_name) === targetNorm)
        );
      });

      if (matched) {
        return await erpnext.get(
          `/api/resource/Healthcare Practitioner/${encodeURIComponent(matched.name)}`,
          PractitionerDocSchema,
          { revalidate: 3600, tags: [`practitioner-${matched.name}`] }
        );
      }
    } catch {
      // Ignore list fetch errors and proceed to throw standard ConfigurationError
    }

    throw new ConfigurationError(
      `Healthcare Practitioner: ${practitionerId}`,
      `Practitioner not found in ERPNext. Verify the ID '${practitionerId}' matches the 'name' field of a Healthcare Practitioner document in ERPNext → Healthcare → Healthcare Practitioner.`
    );
  }
);

/**
 * Returns the service unit for a practitioner's first schedule link (if any).
 * Used to populate the 'service_unit' field on Patient Appointment.
 */
export function resolveServiceUnit(practitioner: PractitionerDoc): string | undefined {
  return practitioner.practitioner_schedules[0]?.service_unit ?? undefined;
}

const ActivePractitionerListItemSchema = z.object({
  name: z.string(),
  practitioner_name: z.string().optional().nullable(),
});

const ActivePractitionerListSchema = z.array(ActivePractitionerListItemSchema);

export interface ActivePractitionerSummary {
  readonly id: string;
  readonly name: string;
}

/**
 * Fetches active Healthcare Practitioners from ERPNext with a 1-hour tagged cache.
 * Used to populate practitioner assignment selectors without delaying initial SSR paint.
 */
export const listActivePractitioners = cache(
  async (): Promise<readonly ActivePractitionerSummary[]> => {
    const params = new URLSearchParams({
      fields: JSON.stringify(['name', 'practitioner_name']),
      filters: JSON.stringify([['status', '=', 'Active']]),
      limit_page_length: '100',
      order_by: 'practitioner_name asc',
    });

    const rows = await erpnext.get<z.infer<typeof ActivePractitionerListSchema>>(
      `/api/resource/Healthcare Practitioner?${params.toString()}`,
      ActivePractitionerListSchema,
      {
        revalidate: 3600,
        tags: [PATIENT_EDIT_CONFIG.cacheTags.practitionersList],
      }
    );

    return (rows ?? []).map((row) => ({
      id: row.name,
      name: (row.practitioner_name || row.name).trim(),
    }));
  }
);
