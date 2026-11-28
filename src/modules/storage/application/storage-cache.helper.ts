import { revalidateTag } from 'next/cache';

/**
 * Invalidates Next.js cache tags associated with a patient's ERPNext File records.
 */
export function invalidatePatientFileCache(patientId: string): void {
  try {
    revalidateTag(`patient-${patientId}`, { expire: 0 });
    revalidateTag('doctype-file', { expire: 0 });
  } catch {
    // Next.js cache APIs are unavailable outside request context (e.g. unit tests / workers)
  }
}
