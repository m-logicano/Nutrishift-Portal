import {
  getAppointmentVitalSigns,
  getPatientVitalSigns,
} from '@/lib/erpnext/services';
import { mapVitalSignsDoc } from '@/modules/care/infrastructure/erpnext-care.gateway';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';

export interface AppointmentVitalsBundle {
  readonly appointmentVitals: VitalSignsRecord | null;
  readonly patientHistory: VitalSignsRecord[];
}

/**
 * Pure read service retrieving visit-specific vitals and patient historical records.
 * Exposed via HTTP GET Route Handler so client modal reads never trigger RSC revalidation loops.
 */
export async function getAppointmentVitalsBundle(
  appointmentId: string,
  patientId: string
): Promise<AppointmentVitalsBundle> {
  if (!appointmentId && !patientId) {
    throw new Error('Appointment ID or Patient ID is required');
  }

  const [apptDoc, historyDocs] = await Promise.all([
    appointmentId ? getAppointmentVitalSigns(appointmentId) : Promise.resolve(null),
    patientId ? getPatientVitalSigns(patientId) : Promise.resolve([]),
  ]);

  return {
    appointmentVitals: apptDoc ? mapVitalSignsDoc(apptDoc) : null,
    patientHistory: (historyDocs || []).map(mapVitalSignsDoc),
  };
}
