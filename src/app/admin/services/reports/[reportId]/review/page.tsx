import React from 'react';
import { notFound } from 'next/navigation';
import {
  amendServiceReportAction,
  retryServiceReportSyncTargetAction,
  uploadReportDocumentAndExtractAction,
  verifyAndSyncServiceReportAction,
} from '@/actions/service-reports';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { serviceReportRepository } from '@/modules/service-reports/infrastructure/service-report.repo';
import { ensureServiceReportTemplatesRegistered } from '@/modules/service-reports/templates/register-templates';
import { serviceReportTemplateRegistry } from '@/modules/service-reports/templates/template-registry';
import { getPatientProfile } from '@/lib/erpnext/services';
import { computePatientAge } from '@/lib/patients/patient-profile-metrics';
import { DocumentExtractionReview } from '@/components/diagnostics/DocumentExtractionReview';

interface PageProps {
  readonly params: Promise<{ reportId: string }>;
}

/**
 * Clinic split-screen verification workspace for any registered ServiceReportTemplate.
 */
export default async function AdminServiceReportReviewPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const [, { locale }, { reportId }] = await Promise.all([
    requirePermission('clinical:inbody:read'),
    resolveAdminLocale(),
    params,
  ]);
  ensureServiceReportTemplatesRegistered();

  const decodedId = decodeURIComponent(reportId);
  const report = await serviceReportRepository.findById(decodedId);

  if (!report) {
    notFound();
  }

  const [template, patientProfile] = await Promise.all([
    Promise.resolve(serviceReportTemplateRegistry.getByTemplateId(report.templateId)),
    getPatientProfile(report.patientId).catch(() => null),
  ]);

  const documentProxyUrl = report.documentId
    ? `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(report.documentId)}?action=view`
    : null;

  const patientAge = patientProfile?.dob ? computePatientAge(patientProfile.dob) : null;

  return (
    <DocumentExtractionReview
      report={report}
      templateMeta={{
        templateId: template.templateId,
        nameAr: template.nameAr,
        nameEn: template.nameEn,
      }}
      fields={template.fields}
      documentProxyUrl={documentProxyUrl}
      locale={locale}
      patientName={patientProfile?.patient_name || report.patientId}
      patientCode={patientProfile?.name || report.patientId}
      patientAge={patientAge}
      patientGender={patientProfile?.sex || null}
      onVerifyAndSync={verifyAndSyncServiceReportAction}
      onAmend={amendServiceReportAction}
      onRetrySyncTarget={retryServiceReportSyncTargetAction}
      onReplaceDocument={uploadReportDocumentAndExtractAction}
    />
  );
}
