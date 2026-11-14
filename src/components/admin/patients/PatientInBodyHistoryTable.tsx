import React from 'react';
import Link from 'next/link';
import { ExternalLink, Scale } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { diagnosticsCopyAr } from '@/copy/diagnostics.ar';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface PatientInBodyHistoryTableProps {
  readonly assessments: readonly PatientInBodyAssessmentRecord[];
  readonly copy?: DiagnosticsCopy;
}

function formatNullableMetric(value: number | null): string {
  return value !== null ? String(value) : '—';
}

/**
 * Renders the verified historical ledger of patient InBody assessments with
 * trace links back to the governing ServiceReport verification record.
 */
export function PatientInBodyHistoryTable({
  assessments,
  copy = diagnosticsCopyAr,
}: PatientInBodyHistoryTableProps): React.ReactElement {
  const { patientInBody, captureMethods } = copy;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
        <CardTitle className="text-base text-slate-900 flex items-center gap-2">
          <Scale className="w-5 h-5 text-emerald-600" />
          {patientInBody.historyTableTitle}
        </CardTitle>
        <Badge variant="default" className="text-xs font-mono">
          {assessments.length}
        </Badge>
      </CardHeader>
      <CardContent className="pt-4">
        {assessments.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            {patientInBody.emptyState}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.assessedAtLabel}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.weightKg}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.bmi}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.pbf}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.smmKg}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.bfmKg}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.visceralFatLevel}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.metrics.bmrKcal}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.sourceMethodLabel}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{patientInBody.verifiedByLabel}</TableHead>
                  <TableHead className="text-right text-xs font-semibold">{copy.reportsQueue.columns.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {assessments.map((row) => (
                  <TableRow key={row.id} className="hover:bg-slate-50">
                    <TableCell className="font-mono text-xs text-slate-700">
                      {formatDateDDMMYYYY(row.assessedAt)}
                    </TableCell>
                    <TableCell className="font-mono font-bold text-emerald-700">
                      {row.weightKg}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{formatNullableMetric(row.bmi)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatNullableMetric(row.pbf)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatNullableMetric(row.smmKg)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatNullableMetric(row.bfmKg)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatNullableMetric(row.visceralFatLevel)}</TableCell>
                    <TableCell className="font-mono text-xs">{formatNullableMetric(row.bmrKcal)}</TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {captureMethods[row.captureMethod]}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{row.verifiedBy}</TableCell>
                    <TableCell>
                      <Link
                        href={DIAGNOSTICS_CONFIG.routes.adminReportReview(row.serviceReportId)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                      >
                        <span>{patientInBody.openReportLabel}</span>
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
  );
}
