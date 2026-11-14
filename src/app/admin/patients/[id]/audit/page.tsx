import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientAuditLogs } from '@/lib/audit/logger';
import { PatientAuditLogTable } from '@/components/admin/patients/PatientAuditLogTable';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Patient audit trail sub-route streaming only recent Redis audit entries.
 */
export default async function AdminPatientAuditPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requireStaff();
  const { id } = await params;
  const patientId = decodeURIComponent(id);
  const auditLogs = await getPatientAuditLogs(patientId, 30);

  return <PatientAuditLogTable auditLogs={auditLogs} />;
}
