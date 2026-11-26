'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import type { ApprovedClinicalInvestigationExportDto } from '@/modules/investigations/application/export-clinical-report.service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ClinicalInvestigationPrintDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly locale: AdminUiLocale;
  readonly patientId: string;
}

export function ClinicalInvestigationPrintDialog({
  open,
  onOpenChange,
  locale,
  patientId,
}: ClinicalInvestigationPrintDialogProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const [state, setState] = useState<{
    readonly forPatientId: string | null;
    readonly error: string | null;
    readonly data: ApprovedClinicalInvestigationExportDto | null;
  }>({ forPatientId: null, error: null, data: null });

  const loading = open && state.forPatientId !== patientId;
  const errorMsg = state.forPatientId === patientId ? state.error : null;
  const report = state.forPatientId === patientId ? state.data : null;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();

    fetch(
      `${INVESTIGATIONS_CONFIG.api.patientSummary(patientId)}?mode=approved_export`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load approved report.');
        return (await res.json()) as ApprovedClinicalInvestigationExportDto;
      })
      .then((dto) => {
        if (!controller.signal.aborted) {
          setState({ forPatientId: patientId, error: null, data: dto });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState({
            forPatientId: patientId,
            error: err instanceof Error ? err.message : copy.errors.invalidInput,
            data: null,
          });
        }
      });

    return () => controller.abort();
  }, [open, patientId, copy.errors.invalidInput]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={LOCALE_CONFIG.dirByUiLocale[locale]}
        className="max-w-4xl max-h-[92vh] overflow-y-auto bg-white text-slate-900 border-slate-200"
      >
        <DialogHeader className="print:hidden">
          <DialogTitle className="text-[#1C3B2B] font-bold">
            {copy.dossier.exportApprovedPdfBtn}
          </DialogTitle>
        </DialogHeader>

        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden;
            }
            #nutrishift-approved-investigations-print,
            #nutrishift-approved-investigations-print * {
              visibility: visible;
            }
            #nutrishift-approved-investigations-print {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
          }
        `}</style>

        {loading && (
          <div className="py-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#1C3B2B]" />
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {report && !loading && (
          <div
            id="nutrishift-approved-investigations-print"
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-start justify-between border-b border-[#1C3B2B]/20 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#1C3B2B]">{copy.print.clinicTitle}</h2>
                <p className="text-sm font-semibold text-[#C59B48]">
                  {copy.print.approvedReportDocTitle}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {copy.print.verifiedOnlyDisclaimer}
                </p>
              </div>
              <div className="text-end text-xs space-y-1">
                <div className="font-semibold text-slate-900">{report.patientName}</div>
                <div className="text-slate-500">
                  {copy.print.patientIdLabel}: {report.patientId}
                </div>
                <div className="text-slate-500">
                  {copy.print.dateLabel}: {report.generatedAtIso.slice(0, 10)}
                </div>
              </div>
            </div>

            {report.results.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">{copy.queue.noResults}</p>
            ) : (
              <div className="space-y-4">
                {report.results.map((item) => (
                  <div
                    key={item.resultId}
                    className="rounded-lg border border-slate-200 p-4 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-bold text-[#1C3B2B]">
                        {copy.domains[item.domain]} • {item.reportDate}
                      </span>
                      <span className="text-slate-500">
                        {item.performingCenter ?? '—'} •{' '}
                        <Badge variant="outline">{copy.resultStatuses[item.status]}</Badge>
                      </span>
                    </div>

                    {item.payload.domain === 'laboratory' && (
                      <table className="w-full text-start border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-1.5 text-start">{copy.review.analyteColumns.name}</th>
                            <th className="py-1.5 text-start">{copy.review.analyteColumns.value}</th>
                            <th className="py-1.5 text-start">{copy.review.analyteColumns.refRange}</th>
                            <th className="py-1.5 text-start">{copy.review.analyteColumns.flag}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {item.payload.analytes.map((a, idx) => (
                            <tr key={`${a.analyteCode}-${idx}`}>
                              <td className="py-1.5 font-medium">
                                {isAr && a.analyteNameAr ? a.analyteNameAr : a.analyteNameEn}
                              </td>
                              <td className="py-1.5">
                                {a.numericValue ?? a.textValue ?? a.reportedValue ?? '—'}{' '}
                                {a.unit ?? a.reportedUnit ?? ''}
                              </td>
                              <td className="py-1.5 text-slate-500">
                                {a.refLow !== null || a.refHigh !== null
                                  ? `${a.refLow ?? ''} – ${a.refHigh ?? ''}`
                                  : a.refRangeText ?? '—'}
                              </td>
                              <td className="py-1.5">{copy.flags[a.flag]}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {item.payload.domain === 'imaging' && (
                      <div className="space-y-1">
                        <div className="font-semibold">
                          {item.payload.modality} — {item.payload.bodyRegion}
                        </div>
                        <p className="text-slate-700">{item.payload.findings}</p>
                        <p className="font-semibold text-[#1C3B2B]">{item.payload.conclusion}</p>
                      </div>
                    )}

                    {item.payload.domain === 'other' && (
                      <div className="space-y-1">
                        <div className="font-semibold">{item.payload.studyTitle}</div>
                        <p className="text-slate-700">{item.payload.summaryFindings}</p>
                        <p className="font-semibold text-[#1C3B2B]">{item.payload.conclusion}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="print:hidden">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {copy.print.closeBtn}
          </Button>
          <Button
            type="button"
            disabled={loading || !report}
            onClick={() => window.print()}
            className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
          >
            <Printer className="w-4 h-4 me-2 text-[#C59B48]" />
            {copy.print.printNowBtn}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
