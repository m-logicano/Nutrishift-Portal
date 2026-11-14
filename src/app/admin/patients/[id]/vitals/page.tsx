import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientVitalSigns } from '@/lib/erpnext/services';
import { PatientVitalsTable } from '@/components/admin/patients/PatientVitalsTable';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Patient vital signs sub-route streaming only anthropometric & vitals records.
 */
export default async function AdminPatientVitalsPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requireStaff();
  const { id } = await params;
  const patientId = decodeURIComponent(id);
  const vitalSigns = await getPatientVitalSigns(patientId);

  return <PatientVitalsTable vitalSigns={vitalSigns} />;
}
