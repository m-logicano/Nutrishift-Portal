import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientInvoices, getPatientProfile } from '@/lib/erpnext/services';
import { PatientInvoicesList } from '@/components/admin/patients/PatientInvoicesList';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Patient billing sub-route streaming only ERPNext sales invoices.
 */
export default async function AdminPatientInvoicesPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requireStaff();
  const { id } = await params;
  const patientId = decodeURIComponent(id);
  const profile = await getPatientProfile(patientId);
  const invoices = profile?.customer ? await getPatientInvoices(profile.customer) : [];

  return <PatientInvoicesList invoices={invoices} />;
}
