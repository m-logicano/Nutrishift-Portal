'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Printer, X, FileText, Receipt, Check } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import { Button } from '@/components/ui/button';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import { InBodyPrintableDocument } from './InBodyPrintableDocument';
import {
  getPrintPageCss,
  THERMAL_WIDTH_OPTIONS,
  type PrintPaperFormat,
  type ThermalWidthMm,
} from './print-page-rules';
import './inbody-print.css';

export interface InBodyReportPrintDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly templateTitle: string;
  readonly fields: readonly ServiceReportFieldDef[];
  readonly values: Readonly<Record<string, unknown>>;
  readonly assessedAt: string;
  readonly patientName?: string | null;
  readonly patientCode?: string | null;
  readonly patientAge?: number | null;
  readonly patientGender?: string | null;
  readonly verifiedBy?: string | null;
  readonly locale?: AdminUiLocale;
}

const THERMAL_PREVIEW_WIDTH_CLASS: Readonly<Record<ThermalWidthMm, string>> = {
  80: 'w-[80mm] max-w-full border border-dashed border-stone-300 print:border-none print:w-full print:max-w-[80mm]',
  70: 'w-[70mm] max-w-full border border-dashed border-stone-300 print:border-none print:w-full print:max-w-[70mm]',
  60: 'w-[60mm] max-w-full border border-dashed border-stone-300 print:border-none print:w-full print:max-w-[60mm]',
};

function getPreviewWidthClass(format: PrintPaperFormat, thermalWidthMm: ThermalWidthMm): string {
  if (format === 'thermal') return THERMAL_PREVIEW_WIDTH_CLASS[thermalWidthMm];
  if (format === 'a5') return 'max-w-[580px] print:max-w-none';
  return 'max-w-2xl print:max-w-none';
}

/**
 * Interactive print preview and native print dialog supporting A4, A5, and 80/70/60mm thermal paper.
 */
export function InBodyReportPrintDialog({
  isOpen,
  onClose,
  templateTitle,
  fields,
  values,
  assessedAt,
  patientName,
  patientCode,
  patientAge,
  patientGender,
  verifiedBy,
  locale = 'ar',
}: InBodyReportPrintDialogProps): React.ReactElement {
  const [format, setFormat] = useState<PrintPaperFormat>('a4');
  const [thermalWidthMm, setThermalWidthMm] = useState<ThermalWidthMm>(80);
  const copy = getDiagnosticsCopy(locale);
  const pCopy = copy.review.print;

  function handleTriggerPrint(): void {
    window.print();
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        {isOpen && (
          <style data-inbody-page-rule="true">{getPrintPageCss(format, thermalWidthMm)}</style>
        )}
        <Dialog.Overlay
          data-inbody-print-hide="true"
          className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 print:hidden"
        />
        <Dialog.Content
          dir={locale === 'en' ? 'ltr' : 'rtl'}
          data-inbody-print-dialog="true"
          className="fixed left-[50%] top-[50%] z-50 w-full max-w-4xl translate-x-[-50%] translate-y-[-50%] rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 max-h-[92vh] flex flex-col print:block print:static print:inset-auto print:translate-x-0 print:translate-y-0 print:m-0 print:p-0 print:border-none print:shadow-none print:w-full print:max-w-none print:h-auto print:max-h-none print:overflow-visible"
        >
          {/* Header Controls (hidden on print) */}
          <div
            data-inbody-print-hide="true"
            className="flex items-center justify-between pb-4 border-b border-stone-100 shrink-0 print:hidden"
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#1C3B2B]/10 text-[#1C3B2B] flex items-center justify-center">
                <Printer className="w-4 h-4" />
              </div>
              <div>
                <Dialog.Title className="text-sm font-bold text-stone-900">
                  {pCopy.printDialogTitle}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-stone-500">
                  {templateTitle} • {assessedAt || '-'}
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Paper Format Switcher (hidden on print) */}
          <div
            data-inbody-print-hide="true"
            className="py-3 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-stone-700">{pCopy.printFormatLabel}:</span>
              <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFormat('a4')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    format === 'a4'
                      ? 'bg-white text-[#1C3B2B] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>A4</span>
                  {format === 'a4' && <Check className="w-3 h-3 text-emerald-600" />}
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('a5')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    format === 'a5'
                      ? 'bg-white text-[#1C3B2B] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>A5</span>
                  {format === 'a5' && <Check className="w-3 h-3 text-emerald-600" />}
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('thermal')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    format === 'thermal'
                      ? 'bg-white text-[#1C3B2B] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>{thermalWidthMm}mm</span>
                  {format === 'thermal' && <Check className="w-3 h-3 text-emerald-600" />}
                </button>
              </div>

              {format === 'thermal' && (
                <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
                  {THERMAL_WIDTH_OPTIONS.map((widthMm) => (
                    <button
                      key={widthMm}
                      type="button"
                      onClick={() => setThermalWidthMm(widthMm)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold font-mono transition-all cursor-pointer ${
                        thermalWidthMm === widthMm
                          ? 'bg-white text-[#1C3B2B] shadow-xs'
                          : 'text-stone-500 hover:text-stone-900'
                      }`}
                    >
                      {widthMm}mm
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Button
              type="button"
              onClick={handleTriggerPrint}
              className="bg-[#1C3B2B] hover:bg-[#163023] text-white gap-2 text-xs font-bold shadow-xs px-4 h-9 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{pCopy.printNow}</span>
            </Button>
          </div>

          {/* Interactive Live Document Preview Container */}
          <div className="flex-1 overflow-y-auto py-4 bg-stone-100/60 rounded-xl my-2 p-4 print:block print:p-0 print:m-0 print:bg-white print:overflow-visible print:flex-none">
            <div
              className={`mx-auto bg-white shadow-md rounded-lg overflow-hidden transition-all duration-200 print:shadow-none print:rounded-none print:overflow-visible ${getPreviewWidthClass(format, thermalWidthMm)}`}
            >
              <InBodyPrintableDocument
                templateTitle={templateTitle}
                fields={fields}
                values={values}
                assessedAt={assessedAt}
                patientName={patientName}
                patientCode={patientCode}
                patientAge={patientAge}
                patientGender={patientGender}
                verifiedBy={verifiedBy}
                format={format}
                thermalWidthMm={thermalWidthMm}
                locale={locale}
              />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
