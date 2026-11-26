import React from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { getPatientProfile } from '@/lib/erpnext/services';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { investigationOrderRepository } from '@/modules/investigations/infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '@/modules/investigations/infrastructure/repositories/investigation-result.repo';
import { OrderDetailAndRequisitionView } from '@/views/admin/investigations/OrderDetailAndRequisitionView';

interface OrderPageProps {
  readonly params: Promise<{ orderId: string }>;
}

/**
 * Clinic External Investigation Order Detail, Upload Link Dispatch & Printable Requisition Page.
 */
export default async function AdminInvestigationOrderDetailPage({
  params,
}: OrderPageProps): Promise<React.ReactElement> {
  const [, { locale }, { orderId }, headerStore] = await Promise.all([
    requirePermission('clinical:investigations:read'),
    resolveAdminLocale(),
    params,
    headers(),
  ]);

  const tenantId = getRequiredDefaultTenantId();
  const decodedOrderId = decodeURIComponent(orderId);
  const order = await investigationOrderRepository.findById(tenantId, decodedOrderId);
  if (!order) {
    notFound();
  }

  const [linkedResults, patient] = await Promise.all([
    investigationResultRepository.listByOrder(tenantId, order.id),
    getPatientProfile(order.patientId).catch(() => null),
  ]);

  const host = headerStore.get('host') || 'localhost:3000';
  const proto = headerStore.get('x-forwarded-proto') || 'http';
  const baseOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim() || `${proto}://${host}`;

  return (
    <OrderDetailAndRequisitionView
      locale={locale}
      order={order}
      linkedResults={linkedResults}
      patientName={patient?.patient_name || order.patientId}
      practitionerName={order.practitionerId}
      baseOrigin={baseOrigin}
    />
  );
}
