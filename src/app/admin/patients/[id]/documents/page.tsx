import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientFiles } from '@/lib/erpnext/services';
import { PatientDocumentsGrid } from '@/components/admin/patients/PatientDocumentsGrid';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Patient documents sub-route streaming only attached diet plans and clinical files.
 */
export default async function AdminPatientDocumentsPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requireStaff();
  const { id } = await params;
  const patientId = decodeURIComponent(id);
  const files = await getPatientFiles(patientId);

  return <PatientDocumentsGrid files={files} />;
}
