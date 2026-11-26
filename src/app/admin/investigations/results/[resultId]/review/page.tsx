import React from 'react';
import { notFound } from 'next/navigation';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { getPatientProfile } from '@/lib/erpnext/services';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { hasPermission, requirePermission } from '@/modules/auth/application/permission-engine';
import { investigationCatalogRepository } from '@/modules/investigations/infrastructure/repositories/investigation-catalog.repo';
import { investigationOrderRepository } from '@/modules/investigations/infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '@/modules/investigations/infrastructure/repositories/investigation-result.repo';
import { ResultSplitScreenReviewView } from '@/views/admin/investigations/ResultSplitScreenReviewView';

interface ReviewPageProps {
  readonly params: Promise<{ resultId: string }>;
}

/**
 * Split-Screen Clinician Investigation Result Review, Verification, Alias Promotion & Amendment Page.
 */
export default async function AdminInvestigationResultReviewPage({
  params,
}: ReviewPageProps): Promise<React.ReactElement> {
  const [ctx, { locale }, { resultId }] = await Promise.all([
    requirePermission('clinical:investigations:read'),
    resolveAdminLocale(),
    params,
  ]);

  const tenantId = getRequiredDefaultTenantId();
  const decodedId = decodeURIComponent(resultId);
  const result = await investigationResultRepository.findById(tenantId, decodedId);
  if (!result) {
    notFound();
  }

  const [patient, catalogItems, patientOrders] = await Promise.all([
    getPatientProfile(result.patientId).catch(() => null),
    investigationCatalogRepository.listCatalogItems(tenantId, { activeOnly: true }),
    investigationOrderRepository.listByPatient(tenantId, result.patientId),
  ]);

  const openOrders = patientOrders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled'
  );

  return (
    <ResultSplitScreenReviewView
      locale={locale}
      result={result}
      patientName={patient?.patient_name ?? result.patientId}
      catalogItems={catalogItems}
      openOrdersForPatient={openOrders}
      canVerify={hasPermission(ctx, 'clinical:investigations:verify')}
      canAmend={hasPermission(ctx, 'clinical:investigations:amend')}
      canIngest={hasPermission(ctx, 'clinical:investigations:ingest')}
    />
  );
}
