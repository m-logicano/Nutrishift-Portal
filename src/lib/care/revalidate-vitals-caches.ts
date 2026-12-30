import { revalidatePath, revalidateTag } from 'next/cache';
import { CARE_CONFIG } from '@/config/care';

/**
 * Invalidates ERPNext Vital Signs cache tags and related admin routes
 * whenever vitals are recorded, updated, or synced from InBody/service reports.
 */
export function revalidateVitalsCaches(
  patientId: string,
  appointmentId?: string | null
): void {
  revalidateTag(`patient-${patientId}`, { expire: 0 });
  revalidateTag('doctype-vital_signs', { expire: 0 });
  revalidateTag(CARE_CONFIG.cache.tag, { expire: 0 });
  revalidatePath(CARE_CONFIG.routes.vitals.root);
  revalidatePath(`/admin/patients/${encodeURIComponent(patientId)}`);
  if (appointmentId) {
    revalidatePath('/admin/appointments');
  }
}
