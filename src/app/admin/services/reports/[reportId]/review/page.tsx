import React from 'react';
import { notFound } from 'next/navigation';
import {
  amendServiceReportAction,
  retryServiceReportSyncTargetAction,
  uploadReportDocumentAndExtractAction,
  verifyAndSyncServiceReportAction,
} from '@/actions/service-reports';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { diagnosticsCopyAr } from '@/copy/diagnostics.ar';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { serviceReportRepository } from '@/modules/service-reports/infrastructure/service-report.repo';
import { ensureServiceReportTemplatesRegistered } from '@/modules/service-reports/templates/register-templates';
import { serviceReportTemplateRegistry } from '@/modules/service-reports/templates/template-registry';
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
  await requirePermission('clinical:inbody:read');
  ensureServiceReportTemplatesRegistered();

  const { reportId } = await params;
  const decodedId = decodeURIComponent(reportId);
  const report = await serviceReportRepository.findById(decodedId);

  if (!report) {
    notFound();
  }

  const template = serviceReportTemplateRegistry.getByTemplateId(report.templateId);
  const documentProxyUrl = report.documentId
    ? `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(report.documentId)}?action=view`
    : null;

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
      locale="ar"
      copy={diagnosticsCopyAr}
      onVerifyAndSync={verifyAndSyncServiceReportAction}
      onAmend={amendServiceReportAction}
      onRetrySyncTarget={retryServiceReportSyncTargetAction}
      onReplaceDocument={uploadReportDocumentAndExtractAction}
    />
  );
}
