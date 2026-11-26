'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Link2, RefreshCw, ShieldCheck, ZoomIn, ZoomOut } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import {
  linkAdHocResultToOrderAction,
  reExtractInvestigationResultAction,
  retryEhrSyncAction,
} from '@/actions/investigations';
import type { ProposedClinicalAction } from '@/modules/clinical-actions/domain/clinical-action.types';
import type { InvestigationCatalogItem } from '@/modules/investigations/domain/catalog.types';
import type { InvestigationOrder } from '@/modules/investigations/domain/order.types';
import type { InvestigationResultRecord } from '@/modules/investigations/domain/result.types';
import { InvestigationResultReviewEditor } from '@/components/admin/investigations/InvestigationResultReviewEditor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ResultSplitScreenReviewViewProps {
  readonly locale: AdminUiLocale;
  readonly result: InvestigationResultRecord;
  readonly patientName: string;
  readonly catalogItems: readonly InvestigationCatalogItem[];
  readonly openOrdersForPatient: readonly InvestigationOrder[];
  readonly canVerify: boolean;
  readonly canAmend: boolean;
  readonly canIngest: boolean;
}

export function ResultSplitScreenReviewView({
  locale,
  result,
  patientName,
  catalogItems,
  openOrdersForPatient,
  canVerify,
  canAmend,
  canIngest,
}: ResultSplitScreenReviewViewProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const router = useRouter();
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [reExtracting, setReExtracting] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(openOrdersForPatient[0]?.id ?? '');
  const [actionError, setActionError] = useState<string | null>(null);
  const [clinicalActions, setClinicalActions] = useState<readonly ProposedClinicalAction[]>([]);

  const activeDoc = result.documents[selectedDocIndex] ?? null;
  const activeDocUrl = activeDoc
    ? `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(activeDoc.documentId)}?action=view`
    : null;

  const handleReExtract = async (): Promise<void> => {
    setReExtracting(true);
    setActionError(null);
    const res = await reExtractInvestigationResultAction(result.id);
    setReExtracting(false);
    if (!res.success) {
      setActionError(res.error ?? copy.errors.invalidInput);
      return;
    }
    router.refresh();
  };

  const handleRetrySync = async (): Promise<void> => {
    setRetryingSync(true);
    setActionError(null);
    const res = await retryEhrSyncAction(result.id);
    setRetryingSync(false);
    if (!res.success) {
      setActionError(res.error ?? copy.errors.invalidInput);
      return;
    }
    router.refresh();
  };

  const handleLinkOrder = async (): Promise<void> => {
    const order = openOrdersForPatient.find((o) => o.id === selectedOrderId);
    if (!order || order.items.length === 0) return;
    setActionError(null);
    const res = await linkAdHocResultToOrderAction({
      resultId: result.id,
      expectedResultVersion: result.version,
      orderId: order.id,
      matchedOrderItemIds: order.items.map((i) => i.id),
    });
    if (!res.success) {
      setActionError(res.error ?? copy.errors.invalidInput);
      return;
    }
    router.refresh();
  };

  return (
    <div
      dir={LOCALE_CONFIG.dirByUiLocale[locale]}
      className="container mx-auto max-w-7xl py-6 px-4 space-y-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href={INVESTIGATIONS_CONFIG.routes.patientInvestigationsSection(result.patientId)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#1C3B2B]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {patientName}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-[#1C3B2B]">{copy.review.workspaceTitle}</h1>
            <Badge variant="outline">{copy.resultStatuses[result.status]}</Badge>
            <Badge variant="outline">{copy.ehrSyncStatuses[result.ehrSyncStatus.state]}</Badge>
            <Badge variant="secondary">v{result.version}</Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canIngest && result.documents.length > 0 && result.status !== 'final' && result.status !== 'amended' && (
            <Button size="sm" variant="outline" onClick={handleReExtract} disabled={reExtracting}>
              <RefreshCw className={`w-3.5 h-3.5 me-1.5 ${reExtracting ? 'animate-spin' : ''}`} />
              {copy.review.reExtractBtn}
            </Button>
          )}
          {result.ehrSyncStatus.state === 'failed' && canVerify && (
            <Button size="sm" variant="outline" onClick={handleRetrySync} disabled={retryingSync}>
              <ShieldCheck className="w-3.5 h-3.5 me-1.5 text-[#C59B48]" />
              {copy.review.retryEhrSyncBtn}
            </Button>
          )}
        </div>
      </header>

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {actionError}
        </div>
      )}

      {!result.orderId && openOrdersForPatient.length > 0 && canVerify && (
        <Card className="border-[#C59B48]/40 bg-[#C59B48]/5">
          <CardContent className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-[#1C3B2B]">{copy.review.linkToOrderBtn}:</span>
            <div className="flex items-center gap-2">
              <select
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
              >
                {openOrdersForPatient.map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    {ord.orderNumber} ({ord.items.length} tests)
                  </option>
                ))}
              </select>
              <Button size="sm" variant="outline" onClick={handleLinkOrder}>
                <Link2 className="w-3.5 h-3.5 me-1" />
                {copy.review.linkToOrderBtn}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-6 border-slate-200 bg-white">
          <CardHeader className="py-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold text-[#1C3B2B]">
              {copy.review.documentViewerTitle}
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setZoomPercent((z) => Math.max(50, z - 20))}
              >
                <ZoomOut className="w-4 h-4" />
              </Button>
              <span className="text-xs font-mono text-slate-600">{zoomPercent}%</span>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setZoomPercent((z) => Math.min(200, z + 20))}
              >
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.documents.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {result.documents.map((doc, idx) => (
                  <Button
                    key={doc.id}
                    size="sm"
                    variant={idx === selectedDocIndex ? 'default' : 'outline'}
                    onClick={() => setSelectedDocIndex(idx)}
                  >
                    {idx + 1}. {doc.fileName}
                  </Button>
                ))}
              </div>
            )}

            {!activeDocUrl ? (
              <p className="text-xs text-slate-500 py-10 text-center">
                {copy.review.noDocumentMessage}
              </p>
            ) : activeDoc?.mimeType === 'application/pdf' ? (
              <iframe
                src={activeDocUrl}
                title={activeDoc.fileName}
                className="w-full h-[640px] rounded-xl border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="overflow-auto max-h-[640px] rounded-xl border border-slate-200 bg-slate-50 p-2">
                <Image
                  src={activeDocUrl}
                  alt={activeDoc?.fileName ?? 'Diagnostic document'}
                  width={1200}
                  height={1600}
                  unoptimized
                  style={{ width: `${zoomPercent}%`, height: 'auto' }}
                  className="mx-auto rounded-lg"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 border-slate-200 bg-white">
          <CardHeader className="py-3">
            <CardTitle className="text-sm font-bold text-[#1C3B2B]">
              {copy.domains[result.domain]}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <InvestigationResultReviewEditor
              locale={locale}
              result={result}
              catalogItems={catalogItems}
              canVerify={canVerify}
              canAmend={canAmend}
              onClinicalActionsProposed={setClinicalActions}
            />

            {clinicalActions.length > 0 && (
              <div className="rounded-xl border border-[#C59B48]/40 bg-[#C59B48]/10 p-3 space-y-2 text-xs">
                <div className="font-bold text-[#1C3B2B]">
                  {isAr ? 'التوصيات السريرية المقترحة' : 'Proposed Clinical Actions'}
                </div>
                {clinicalActions.map((act) => (
                  <div key={act.ruleId} className="rounded-lg bg-white p-2 border border-slate-200">
                    <div className="font-semibold text-[#1C3B2B]">
                      {isAr ? act.titleAr : act.titleEn}
                    </div>
                    <p className="text-slate-600">{isAr ? act.descriptionAr : act.descriptionEn}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
