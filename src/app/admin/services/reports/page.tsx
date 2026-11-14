import React from 'react';
import Link from 'next/link';
import { ClipboardList, ExternalLink } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { diagnosticsCopyAr } from '@/copy/diagnostics.ar';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  InBodyCaptureMethodSchema,
  ServiceReportStatusSchema,
  type InBodyCaptureMethod,
  type ServiceReportRecord,
  type ServiceReportStatus,
  type TargetSyncState,
} from '@/modules/service-reports/domain/service-report.types';
import { serviceReportRepository } from '@/modules/service-reports/infrastructure/service-report.repo';
import { ensureServiceReportTemplatesRegistered } from '@/modules/service-reports/templates/register-templates';
import { serviceReportTemplateRegistry } from '@/modules/service-reports/templates/template-registry';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface QueuePageProps {
  readonly searchParams: Promise<{
    status?: string;
    captureMethod?: string;
    patientId?: string;
  }>;
}

function parseEnumFilter<T extends string>(
  raw: string | undefined,
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }
): T | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return undefined;
  }
  const parsed = schema.safeParse(trimmed);
  return parsed.success ? parsed.data : undefined;
}

function resolveStatusBadgeVariant(
  status: ServiceReportStatus
): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'final' || status === 'amended') return 'default';
  if (status === 'extraction_failed' || status === 'cancelled') return 'destructive';
  return 'secondary';
}

function renderSyncSummaryBadges(
  syncStatus: Record<string, TargetSyncState>
): React.ReactElement {
  const entries = Object.values(syncStatus);
  if (entries.length === 0) {
    return <span className="text-xs text-slate-400">—</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {entries.map((target) => {
        const variant =
          target.status === 'synced'
            ? 'default'
            : target.status === 'failed'
              ? 'destructive'
              : 'outline';
        const label =
          diagnosticsCopyAr.syncTargets[
            target.targetId as keyof typeof diagnosticsCopyAr.syncTargets
          ] ?? target.targetId;
        const stateLabel = diagnosticsCopyAr.syncStatuses[target.status];
        return (
          <Badge key={target.targetId} variant={variant} className="text-[11px]">
            {label}: {stateLabel}
          </Badge>
        );
      })}
    </div>
  );
}

function resolveTemplateTitle(report: ServiceReportRecord): string {
  const template = serviceReportTemplateRegistry.getByTemplateId(report.templateId);
  return template.nameAr;
}

/**
 * Clinic-wide diagnostic service reports queue filterable by report status,
 * capture method, and patient identifier.
 */
export default async function AdminServiceReportsQueuePage({
  searchParams,
}: QueuePageProps): Promise<React.ReactElement> {
  await requirePermission('clinical:inbody:read');
  ensureServiceReportTemplatesRegistered();

  const resolvedParams = await searchParams;
  const status = parseEnumFilter(resolvedParams.status, ServiceReportStatusSchema);
  const captureMethod = parseEnumFilter(
    resolvedParams.captureMethod,
    InBodyCaptureMethodSchema
  );
  const patientId = resolvedParams.patientId?.trim() || undefined;

  const reports = await serviceReportRepository.listQueue({
    status,
    captureMethod,
    patientId,
  });

  const qCopy = diagnosticsCopyAr.reportsQueue;

  return (
    <div dir="rtl" className="container mx-auto max-w-6xl py-6 px-4 space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardList className="w-6 h-6 text-emerald-600" />
          {qCopy.title}
        </h1>
        <p className="text-xs text-slate-500">{qCopy.subtitle}</p>
      </header>

      <Card>
        <CardContent className="pt-4">
          <form method="GET" className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <label htmlFor="filter-status" className="block text-xs font-medium text-slate-700">
                {qCopy.statusFilterLabel}
              </label>
              <select
                id="filter-status"
                name="status"
                defaultValue={status ?? ''}
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="">{qCopy.allStatusesOption}</option>
                {ServiceReportStatusSchema.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {diagnosticsCopyAr.statuses[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="filter-capture" className="block text-xs font-medium text-slate-700">
                {qCopy.captureMethodFilterLabel}
              </label>
              <select
                id="filter-capture"
                name="captureMethod"
                defaultValue={captureMethod ?? ''}
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="">{qCopy.allCaptureMethodsOption}</option>
                {InBodyCaptureMethodSchema.options.map((opt: InBodyCaptureMethod) => (
                  <option key={opt} value={opt}>
                    {diagnosticsCopyAr.captureMethods[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="filter-patient" className="block text-xs font-medium text-slate-700">
                {qCopy.columns.patient}
              </label>
              <Input
                id="filter-patient"
                name="patientId"
                defaultValue={patientId ?? ''}
                placeholder={qCopy.patientFilterPlaceholder}
                className="text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit" size="sm">
                {qCopy.filterButton}
              </Button>
              <Link
                href={DIAGNOSTICS_CONFIG.routes.adminReportsList}
                className="inline-flex h-9 items-center justify-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {qCopy.resetFilterButton}
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <CardTitle className="text-base text-slate-900">{qCopy.title}</CardTitle>
          <Badge variant="default" className="text-xs font-mono">
            {reports.length}
          </Badge>
        </CardHeader>
        <CardContent className="pt-4">
          {reports.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {qCopy.emptyState}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.patient}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.service}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.billing}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.status}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.captureMethod}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.sync}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.createdAt}</TableHead>
                    <TableHead className="text-right text-xs font-semibold">{qCopy.columns.actions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {reports.map((report) => (
                    <TableRow key={report.id} className="hover:bg-slate-50">
                      <TableCell className="text-xs font-mono font-medium">
                        <Link
                          href={DIAGNOSTICS_CONFIG.routes.patientInBody(report.patientId)}
                          className="text-emerald-700 hover:underline"
                        >
                          {report.patientId}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        <div className="font-medium">{resolveTemplateTitle(report)}</div>
                        <div className="font-mono text-[11px] text-slate-400">{report.serviceCode}</div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {diagnosticsCopyAr.billingSources[report.billingSource]}
                      </TableCell>
                      <TableCell>
                        <Badge variant={resolveStatusBadgeVariant(report.status)} className="text-xs">
                          {diagnosticsCopyAr.statuses[report.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {report.captureMethod
                          ? diagnosticsCopyAr.captureMethods[report.captureMethod]
                          : qCopy.unassignedCaptureMethod}
                      </TableCell>
                      <TableCell>{renderSyncSummaryBadges(report.syncStatus)}</TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {formatDateDDMMYYYY(report.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={DIAGNOSTICS_CONFIG.routes.adminReportReview(report.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          <span>{qCopy.reviewAction}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
