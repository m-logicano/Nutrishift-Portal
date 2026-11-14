import React from 'react';
import { diagnosticsCopyAr } from '@/copy/diagnostics.ar';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { inBodyAssessmentRepository } from '@/modules/service-reports/infrastructure/inbody-assessment.repo';
import { PatientInBodyHistoryTable } from '@/components/admin/patients/PatientInBodyHistoryTable';
import { PatientInBodyQuickCapture } from '@/components/admin/patients/PatientInBodyQuickCapture';
import { PatientInBodyTrendsCard } from '@/components/admin/patients/PatientInBodyTrendsCard';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Patient InBody composition sub-route displaying trend deltas, verified history,
 * and quick capture triggers (H30 LCD, Screenshot OCR, or Manual Entry).
 */
export default async function AdminPatientInBodyPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  await requirePermission('clinical:inbody:read');
  const { id } = await params;
  const patientId = decodeURIComponent(id);
  const assessments = await inBodyAssessmentRepository.listByPatientId(patientId);

  return (
    <div dir="rtl" className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900">
          {diagnosticsCopyAr.patientInBody.title}
        </h2>
        <p className="text-xs text-slate-500">
          {diagnosticsCopyAr.patientInBody.subtitle}
        </p>
      </header>

      <PatientInBodyQuickCapture patientId={patientId} copy={diagnosticsCopyAr} />

      <PatientInBodyTrendsCard
        assessments={assessments}
        copy={diagnosticsCopyAr.patientInBody}
      />

      <PatientInBodyHistoryTable
        assessments={assessments}
        copy={diagnosticsCopyAr}
      />
    </div>
  );
}
