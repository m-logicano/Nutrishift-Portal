'use client';

import React from 'react';
import { Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import type { PrintableOrderRequisitionDto } from '@/modules/investigations/domain/order.types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface OrderRequisitionPrintDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly locale: AdminUiLocale;
  readonly requisition: PrintableOrderRequisitionDto;
}

export function OrderRequisitionPrintDialog({
  open,
  onOpenChange,
  locale,
  requisition,
}: OrderRequisitionPrintDialogProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';

  const domainGroups: readonly {
    key: 'laboratory' | 'imaging' | 'other';
    title: string;
    items: PrintableOrderRequisitionDto['groupedItems']['laboratory'];
  }[] = [
    { key: 'laboratory', title: copy.domains.laboratory, items: requisition.groupedItems.laboratory },
    { key: 'imaging', title: copy.domains.imaging, items: requisition.groupedItems.imaging },
    { key: 'other', title: copy.domains.other, items: requisition.groupedItems.other },
  ];

  const prepLines = isAr
    ? requisition.preparationInstructionsAr.length > 0
      ? requisition.preparationInstructionsAr
      : requisition.preparationInstructionsEn
    : requisition.preparationInstructionsEn.length > 0
      ? requisition.preparationInstructionsEn
      : requisition.preparationInstructionsAr;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={LOCALE_CONFIG.dirByUiLocale[locale]}
        className="max-w-3xl max-h-[92vh] overflow-y-auto bg-white text-slate-900 border-slate-200"
      >
        <DialogHeader className="print:hidden">
          <DialogTitle className="text-[#1C3B2B] font-bold">
            {copy.order.printRequisitionBtn}
          </DialogTitle>
        </DialogHeader>

        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden;
            }
            #nutrishift-order-requisition-print,
            #nutrishift-order-requisition-print * {
              visibility: visible;
            }
            #nutrishift-order-requisition-print {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
          }
        `}</style>

        <div
          id="nutrishift-order-requisition-print"
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-start justify-between border-b border-[#1C3B2B]/20 pb-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#1C3B2B]">{copy.print.clinicTitle}</h2>
              <p className="text-sm font-semibold text-[#C59B48]">{copy.print.requisitionDocTitle}</p>
              <p className="text-xs text-slate-500">{copy.order.externalLabNotice}</p>
            </div>
            <div className="text-end text-xs space-y-1">
              <div className="font-bold text-[#1C3B2B]">
                {copy.order.orderNumberLabel} {requisition.orderNumber}
              </div>
              <div className="text-slate-600">
                {copy.print.dateLabel}: {requisition.issuedAt.slice(0, 10)}
              </div>
              <div className="text-slate-600">
                {copy.order.urgencyLabel}: {copy.urgencies[requisition.urgency]}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
            <div>
              <span className="text-slate-500">{copy.print.patientLabel}: </span>
              <span className="font-semibold text-slate-900">{requisition.patientName}</span>
            </div>
            <div>
              <span className="text-slate-500">{copy.print.patientIdLabel}: </span>
              <span className="font-semibold text-slate-900">{requisition.patientId}</span>
            </div>
            <div>
              <span className="text-slate-500">{copy.print.practitionerLabel}: </span>
              <span className="font-semibold text-slate-900">{requisition.practitionerName}</span>
            </div>
          </div>

          {requisition.clinicalNotes && (
            <div className="text-xs text-slate-700 border border-slate-200 rounded-lg p-3">
              <span className="font-semibold text-[#1C3B2B]">{copy.order.clinicalNotesLabel}: </span>
              {requisition.clinicalNotes}
            </div>
          )}

          <div className="space-y-3">
            {domainGroups
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <div key={group.key} className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#1C3B2B]">
                    {group.title}
                  </h3>
                  <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {group.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-slate-900">
                          {isAr ? item.testNameAr : item.testNameEn}
                        </span>
                        <span className="text-slate-400">
                          {isAr ? item.testNameEn : item.catalogCode}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>

          {prepLines.length > 0 && (
            <div className="rounded-xl border border-[#C59B48]/40 bg-[#C59B48]/10 p-3 space-y-1 text-xs">
              <div className="font-bold text-[#1C3B2B]">{copy.order.prepInstructionsHeading}</div>
              <ul className="list-disc ps-5 space-y-0.5 text-slate-700">
                {prepLines.map((line, idx) => (
                  <li key={`${line}-${idx}`}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {requisition.uploadQrUrl && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#1C3B2B]/20 bg-slate-50 p-4">
              <div className="space-y-1 text-xs">
                <div className="font-bold text-[#1C3B2B]">{copy.order.qrUploadHeading}</div>
                <p className="text-slate-600 break-all">{requisition.uploadQrUrl}</p>
              </div>
              <div className="shrink-0 bg-white p-2 rounded-lg border border-slate-200">
                <QRCodeSVG value={requisition.uploadQrUrl} size={88} />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="print:hidden">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {copy.print.closeBtn}
          </Button>
          <Button
            type="button"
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
