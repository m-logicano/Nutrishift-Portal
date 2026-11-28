'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Loader2, Pencil, Pin, PinOff, Scale } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import { pinPatientInBodyAction, unpinPatientInBodyAction } from '@/actions/inbody-capture';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { InBodyReportViewModal } from './inbody/InBodyReportViewModal';

export interface PatientInBodyHistoryTableProps {
  readonly assessments: readonly PatientInBodyAssessmentRecord[];
  readonly locale: AdminUiLocale;
  readonly patientName?: string | null;
  readonly patientCode?: string | null;
  readonly patientAge?: number | null;
  readonly patientGender?: string | null;
}

function IconActionTooltip({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactElement;
}): React.ReactElement {
  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent
        side="top"
        align="center"
        className="w-auto px-2.5 py-1 text-xs font-semibold text-stone-800 whitespace-nowrap rounded-lg shadow-md"
      >
        {label}
      </HoverCardContent>
    </HoverCard>
  );
}

function formatNullableMetric(value: number | null): string {
  return value !== null ? String(value) : '—';
}

/**
 * Renders the verified historical ledger of patient InBody assessments with
 * pinning controls, device models, read-only view modal, and edit links.
 */
export function PatientInBodyHistoryTable({
  assessments,
  locale,
  patientName,
  patientCode,
  patientAge,
  patientGender,
}: PatientInBodyHistoryTableProps): React.ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [viewReportTarget, setViewReportTarget] = useState<PatientInBodyAssessmentRecord | null>(
    null
  );
  const [confirmPinTarget, setConfirmPinTarget] = useState<PatientInBodyAssessmentRecord | null>(null);
  const [confirmUnpinTarget, setConfirmUnpinTarget] = useState<PatientInBodyAssessmentRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const copy = getDiagnosticsCopy(locale);
  const { patientInBody, captureMethods } = copy;
  const pCopy = patientInBody.pinning;

  function handleConfirmPin(): void {
    if (!confirmPinTarget) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await pinPatientInBodyAction({
        patientId: confirmPinTarget.patientId,
        assessmentId: confirmPinTarget.id,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to pin baseline assessment.');
        return;
      }
      setConfirmPinTarget(null);
      router.refresh();
    });
  }

  function handleConfirmUnpin(): void {
    if (!confirmUnpinTarget) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await unpinPatientInBodyAction({
        patientId: confirmUnpinTarget.patientId,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to unpin baseline assessment.');
        return;
      }
      setConfirmUnpinTarget(null);
      router.refresh();
    });
  }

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
        {errorMsg && (
          <div className="mb-4 rounded-md border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        {assessments.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            {patientInBody.emptyState}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.assessedAtLabel}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.weightKg}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.bmi}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.pbf}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.smmKg}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.bfmKg}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.visceralFatLevel}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.metrics.bmrKcal}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.sourceMethodLabel}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{patientInBody.verifiedByLabel}</TableHead>
                  <TableHead className="text-start text-xs font-semibold">{copy.reportsQueue.columns.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {assessments.map((row) => (
                  <TableRow
                    key={row.id}
                    className={`transition-colors ${row.isPinned ? 'bg-emerald-50/40 hover:bg-emerald-50/60' : 'hover:bg-slate-50'}`}
                  >
                    <TableCell className="text-xs text-slate-700">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono">{formatDateDDMMYYYY(row.assessedAt)}</span>
                        {row.isPinned && (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] gap-0.5 px-1.5 py-0">
                            <Pin className="w-2.5 h-2.5" />
                            <span>{pCopy.pinnedBadge}</span>
                          </Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-stone-400 font-sans block">{row.deviceModel}</span>
                    </TableCell>
                    <TableCell className="font-mono font-bold text-emerald-700">
                      {row.weightKg} kg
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
                      <div className="flex items-center gap-1.5">
                        <IconActionTooltip label={patientInBody.openReportLabel}>
                          <button
                            type="button"
                            onClick={() => setViewReportTarget(row)}
                            aria-label={patientInBody.openReportLabel}
                            title={patientInBody.openReportLabel}
                            data-testid={`view-inbody-report-${row.id}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </IconActionTooltip>

                        <IconActionTooltip label={patientInBody.editReportLabel}>
                          <Link
                            href={DIAGNOSTICS_CONFIG.routes.adminReportReview(row.serviceReportId)}
                            aria-label={patientInBody.editReportLabel}
                            title={patientInBody.editReportLabel}
                            data-testid={`edit-inbody-report-${row.id}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Link>
                        </IconActionTooltip>

                        {row.isPinned ? (
                          <button
                            type="button"
                            onClick={() => setConfirmUnpinTarget(row)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                          >
                            <PinOff className="w-3 h-3" />
                            <span>{pCopy.unpinBaselineAction}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmPinTarget(row)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-emerald-800 hover:underline cursor-pointer"
                          >
                            <Pin className="w-3 h-3" />
                            <span>{pCopy.pinBaselineAction}</span>
                          </button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {/* Pin Confirmation Dialog */}
      <Dialog open={Boolean(confirmPinTarget)} onOpenChange={(open) => !open && setConfirmPinTarget(null)}>
        <DialogContent className="max-w-md bg-white text-stone-900 border-stone-200">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Pin className="w-4 h-4 text-emerald-700" />
              <span>{pCopy.pinConfirmTitle}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-600">
              {pCopy.pinConfirmDesc}
            </DialogDescription>
          </DialogHeader>
          {confirmPinTarget && (
            <div className="p-3 bg-stone-50 rounded-lg border border-stone-200 text-xs space-y-1">
              <div><strong>Date:</strong> {confirmPinTarget.assessedAt}</div>
              <div><strong>Weight:</strong> {confirmPinTarget.weightKg} kg · <strong>Device:</strong> {confirmPinTarget.deviceModel}</div>
            </div>
          )}
          <DialogFooter className="border-t border-stone-100 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmPinTarget(null)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleConfirmPin}
              className="bg-[#1C3B2B] hover:bg-[#163023] text-white text-xs gap-1.5 font-semibold"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{pCopy.pinBaselineAction}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unpin Confirmation Dialog */}
      <Dialog open={Boolean(confirmUnpinTarget)} onOpenChange={(open) => !open && setConfirmUnpinTarget(null)}>
        <DialogContent className="max-w-md bg-white text-stone-900 border-stone-200">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-rose-700 flex items-center gap-2">
              <PinOff className="w-4 h-4 text-rose-600" />
              <span>{pCopy.unpinConfirmTitle}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-600">
              {pCopy.unpinConfirmDesc}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-t border-stone-100 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmUnpinTarget(null)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isPending}
              onClick={handleConfirmUnpin}
              className="text-xs gap-1.5 font-semibold"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{pCopy.unpinBaselineAction}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <InBodyReportViewModal
        assessment={viewReportTarget}
        isOpen={Boolean(viewReportTarget)}
        onClose={() => setViewReportTarget(null)}
        locale={locale}
        patientName={patientName}
        patientCode={patientCode}
        patientAge={patientAge}
        patientGender={patientGender}
      />
    </Card>
  );
}
