import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { getPatientProfile } from '@/lib/erpnext/services';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { hasPermission, requirePermission } from '@/modules/auth/application/permission-engine';
import { investigationOrderRepository } from '@/modules/investigations/infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '@/modules/investigations/infrastructure/repositories/investigation-result.repo';
import { InvestigationsQueueView } from '@/views/admin/investigations/InvestigationsQueueView';

/**
 * Clinic-wide External Investigations & AI Triage Workqueue Page.
 */
export default async function AdminInvestigationsQueuePage(): Promise<React.ReactElement> {
  const [ctx, { locale }] = await Promise.all([
    requirePermission('clinical:investigations:read'),
    resolveAdminLocale(),
  ]);
  const tenantId = getRequiredDefaultTenantId();

  const [orders, results] = await Promise.all([
    investigationOrderRepository.listQueue(tenantId, {
      statuses: ['ordered', 'awaiting_document', 'document_uploaded', 'in_review'],
      limit: 50,
    }),
    investigationResultRepository.listQueue(tenantId, {
      statuses: ['awaiting_document', 'preliminary', 'extraction_failed', 'final', 'amended'],
      limit: 50,
    }),
  ]);

  const patientIds = Array.from(
    new Set([...orders.map((o) => o.patientId), ...results.map((r) => r.patientId)])
  );
  const profiles = await Promise.all(
    patientIds.map(async (id) => ({
      id,
      name: (await getPatientProfile(id).catch(() => null))?.patient_name ?? id,
    }))
  );
  const patientNamesById = Object.fromEntries(profiles.map((p) => [p.id, p.name]));

  return (
    <InvestigationsQueueView
      locale={locale}
      orders={orders}
      results={results}
      patientNamesById={patientNamesById}
      canIngest={hasPermission(ctx, 'clinical:investigations:ingest')}
    />
  );
}
