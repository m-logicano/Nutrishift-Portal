import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientAppointments } from '@/lib/erpnext/services';
import { PatientAppointmentsList } from '@/components/admin/patients/PatientAppointmentsList';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import type { AppointmentAssessmentSummary } from '@/modules/assessments/domain/assessment.types';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Default patient overview sub-route streaming only clinical appointments.
 */
export default async function AdminPatientAppointmentsPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requireStaff();
  const { id } = await params;
  const patientId = decodeURIComponent(id);
  const appointments = await getPatientAppointments(patientId);

  const apptIds = appointments.map((a) => a.name).filter(Boolean);
  let summariesByAppointment: Record<string, AppointmentAssessmentSummary> = {};
  if (apptIds.length > 0) {
    try {
      summariesByAppointment = await assessmentDispatchRepository.findSummariesByAppointmentIds(apptIds);
    } catch (e) {
      console.warn('[AdminPatientAppointmentsPage] Failed to hydrate assessment summaries:', e);
    }
  }

  return (
    <PatientAppointmentsList
      appointments={appointments}
      patientId={patientId}
      summariesByAppointment={summariesByAppointment}
    />
  );
}
