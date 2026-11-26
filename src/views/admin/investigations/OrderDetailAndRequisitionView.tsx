'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Copy, Link2, Printer, XCircle } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import {
  cancelInvestigationOrderAction,
  dispatchOrderUploadLinkAction,
} from '@/actions/investigations';
import type {
  InvestigationOrder,
  PrintableOrderRequisitionDto,
} from '@/modules/investigations/domain/order.types';
import type { InvestigationResultRecord } from '@/modules/investigations/domain/result.types';
import { OrderRequisitionPrintDialog } from '@/components/admin/investigations/OrderRequisitionPrintDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface OrderDetailAndRequisitionViewProps {
  readonly locale: AdminUiLocale;
  readonly order: InvestigationOrder;
  readonly linkedResults: readonly InvestigationResultRecord[];
  readonly patientName: string;
  readonly practitionerName: string;
  readonly baseOrigin: string;
}

export function OrderDetailAndRequisitionView({
  locale,
  order,
  linkedResults,
  patientName,
  practitionerName,
  baseOrigin,
}: OrderDetailAndRequisitionViewProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const router = useRouter();
  const [printOpen, setPrintOpen] = useState(false);
  const [uploadPath, setUploadPath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fullUploadUrl = uploadPath
    ? uploadPath.startsWith('http')
      ? uploadPath
      : `${baseOrigin}${uploadPath}`
    : null;

  const requisition: PrintableOrderRequisitionDto = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    patientName,
    patientId: order.patientId,
    practitionerName,
    issuedAt: order.createdAt,
    urgency: order.urgency,
    clinicalNotes: order.clinicalNotes,
    groupedItems: {
      laboratory: order.items.filter((i) => i.domain === 'laboratory'),
      imaging: order.items.filter((i) => i.domain === 'imaging'),
      other: order.items.filter((i) => i.domain === 'other'),
    },
    preparationInstructionsEn: order.prepSummaryEn?.split(' | ').filter(Boolean) ?? [],
    preparationInstructionsAr: order.prepSummaryAr?.split(' | ').filter(Boolean) ?? [],
    uploadQrUrl: fullUploadUrl,
  };

  const handleMintLink = async (): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    const res = await dispatchOrderUploadLinkAction(order.id);
    setBusy(false);
    if (!res.success || !res.data) {
      setErrorMsg(res.error ?? copy.errors.invalidInput);
      return;
    }
    setUploadPath(res.data.uploadUrl);
    router.refresh();
  };

  const handleCancelOrder = async (): Promise<void> => {
    setBusy(true);
    setErrorMsg(null);
    const res = await cancelInvestigationOrderAction({
      orderId: order.id,
      expectedVersion: order.version,
    });
    setBusy(false);
    if (!res.success) {
      setErrorMsg(res.error ?? copy.errors.invalidInput);
      return;
    }
    router.refresh();
  };

  return (
    <div
      dir={LOCALE_CONFIG.dirByUiLocale[locale]}
      className="container mx-auto max-w-5xl py-6 px-4 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href={INVESTIGATIONS_CONFIG.routes.patientInvestigationsSection(order.patientId)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#1C3B2B]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {patientName}
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#1C3B2B]">
              {copy.order.orderNumberLabel} {order.orderNumber}
            </h1>
            <Badge variant="outline">{copy.orderStatuses[order.status]}</Badge>
            <Badge className="bg-[#C59B48]/15 text-[#1C3B2B]" variant="outline">
              {copy.urgencies[order.urgency]}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {order.status !== 'cancelled' && order.status !== 'completed' && (
            <Button variant="outline" size="sm" onClick={handleMintLink} disabled={busy}>
              <Link2 className="w-4 h-4 me-1.5 text-[#C59B48]" />
              {copy.order.dispatchLinkLabel}
            </Button>
          )}
          <Button
            size="sm"
            className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
            onClick={() => setPrintOpen(true)}
          >
            <Printer className="w-4 h-4 me-1.5 text-[#C59B48]" />
            {copy.order.printRequisitionBtn}
          </Button>
          {order.status !== 'cancelled' && order.status !== 'completed' && (
            <Button variant="outline" size="sm" onClick={handleCancelOrder} disabled={busy}>
              <XCircle className="w-4 h-4 me-1.5 text-red-600" />
              {copy.order.cancelOrderBtn}
            </Button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {fullUploadUrl && (
        <Card className="border-[#C59B48]/40 bg-[#C59B48]/10">
          <CardContent className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-medium text-[#1C3B2B] break-all">{fullUploadUrl}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(fullUploadUrl);
                setCopied(true);
              }}
            >
              <Copy className="w-3.5 h-3.5 me-1.5" />
              {copied ? copy.order.linkCopied : copy.order.copyUploadLinkBtn}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-[#1C3B2B]">
            {copy.uploadPortal.requestedTestsHeading}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {order.clinicalNotes && (
            <p className="rounded-lg bg-slate-50 p-3 text-slate-700">{order.clinicalNotes}</p>
          )}
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between px-3 py-2.5">
                <div>
                  <span className="font-semibold text-slate-900">
                    {isAr ? item.testNameAr : item.testNameEn}
                  </span>{' '}
                  <span className="text-slate-400">({item.catalogCode})</span>
                </div>
                <Badge variant="outline">{copy.domains[item.domain]}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {linkedResults.length > 0 && (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-[#1C3B2B]">
              {copy.queue.resultsReviewTab}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {linkedResults.map((res) => (
              <div
                key={res.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    {copy.domains[res.domain]} • {copy.resultStatuses[res.status]}
                  </div>
                  <div className="text-slate-500">
                    {res.performingCenter ?? '—'} • {res.documents.length} file(s)
                  </div>
                </div>
                <Button asChild size="sm" className="bg-[#1C3B2B] text-white hover:bg-[#163022]">
                  <Link href={INVESTIGATIONS_CONFIG.routes.resultReview(res.id)}>
                    {copy.queue.openReview}
                  </Link>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <OrderRequisitionPrintDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        locale={locale}
        requisition={requisition}
      />
    </div>
  );
}
