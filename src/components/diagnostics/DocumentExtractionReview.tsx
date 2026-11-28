'use client';

import React, { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FileWarning,
  Layers,
  ListFilter,
  Printer,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type {
  InBodyCaptureMethod,
  ServiceReportRecord,
  TargetSyncState,
  VerifyReportInput,
} from '@/modules/service-reports/domain/service-report.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import type { ServiceReportActionResponse } from '@/actions/service-reports';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { CategorizedFieldsEditor } from './CategorizedFieldsEditor';
import { BasicParametersPanel } from './BasicParametersPanel';
import { InBodyReportPrintDialog } from './print/InBodyReportPrintDialog';

export type ReviewTabKey = 'compare' | 'basic' | 'full';

export interface DocumentExtractionReviewProps {
  readonly report: ServiceReportRecord;
  readonly templateMeta: {
    readonly templateId: string;
    readonly nameAr: string;
    readonly nameEn: string;
  };
  readonly fields: readonly ServiceReportFieldDef[];
  readonly documentProxyUrl: string | null;
  readonly documentMimeType?: string | null;
  readonly locale: AdminUiLocale;
  readonly patientName?: string | null;
  readonly patientCode?: string | null;
  readonly patientAge?: number | null;
  readonly patientGender?: string | null;
  readonly onVerifyAndSync: (input: VerifyReportInput) => Promise<ServiceReportActionResponse>;
  readonly onAmend: (input: VerifyReportInput) => Promise<ServiceReportActionResponse>;
  readonly onRetrySyncTarget: (
    input: { reportId: string; targetId: string }
  ) => Promise<ServiceReportActionResponse>;
  readonly onReplaceDocument: (formData: FormData) => Promise<ServiceReportActionResponse>;
  readonly initialConflictMessage?: string | null;
}

export function buildInitialFieldValues(
  fields: readonly ServiceReportFieldDef[],
  report: ServiceReportRecord
): Record<string, string> {
  const initial: Record<string, string> = {};
  for (const field of fields) {
    const verifiedVal = report.verifiedData?.[field.key];
    const extractedVal = report.extractedData?.[field.key]?.value;
    const chosen = verifiedVal ?? extractedVal;
    initial[field.key] = chosen !== null && chosen !== undefined ? String(chosen) : '';
  }
  return initial;
}

export function parseSubmittedFieldValues(
  fields: readonly ServiceReportFieldDef[],
  formValues: Readonly<Record<string, string>>
): Record<string, unknown> {
  const parsed: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = (formValues[field.key] ?? '').trim();
    if (raw === '') {
      if (field.required) {
        parsed[field.key] = undefined;
      }
      continue;
    }
    if (
      field.dataType === 'integer' ||
      field.dataType === 'decimal' ||
      field.dataType === 'percentage' ||
      field.dataType === 'ratio'
    ) {
      const numeric = Number(raw);
      parsed[field.key] = field.dataType === 'integer' ? Math.round(numeric) : numeric;
    } else {
      parsed[field.key] = raw;
    }
  }
  return parsed;
}

export function getRetryableSyncTargets(
  syncStatus: Readonly<Record<string, TargetSyncState>>
): TargetSyncState[] {
  return Object.values(syncStatus).filter((entry) => entry.status === 'failed');
}

function renderSyncStatusBadge(
  state: TargetSyncState,
  copy: DiagnosticsCopy
): React.ReactElement {
  const styles: Record<TargetSyncState['status'], string> = {
    synced: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-slate-100 text-slate-600 border-slate-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <Badge variant="outline" className={`text-xs ${styles[state.status]}`}>
      {copy.syncStatuses[state.status]}
    </Badge>
  );
}

/**
 * Modern InBody Service Report Verification Workspace.
 * Features 3 clinical tabs (Document Compare, Basic Parameters, Full Parameters),
 * dynamic schema-driven field categorization & styling, and adaptive A4/A5/80mm printing.
 */
export function DocumentExtractionReview({
  report: initialReport,
  templateMeta,
  fields,
  documentProxyUrl,
  documentMimeType,
  locale,
  patientName,
  patientCode,
  patientAge,
  patientGender,
  onVerifyAndSync,
  onAmend,
  onRetrySyncTarget,
  onReplaceDocument,
  initialConflictMessage = null,
}: DocumentExtractionReviewProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const isRtl = LOCALE_CONFIG.dirByUiLocale[locale] === 'rtl';
  const statusLabels: Readonly<Record<string, string>> = copy.statuses;
  const syncTargetLabels: Readonly<Record<string, string>> = copy.syncTargets;

  const [activeTab, setActiveTab] = useState<ReviewTabKey>('compare');
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState<boolean>(false);

  const [report, setReport] = useState<ServiceReportRecord>(initialReport);
  const [values, setValues] = useState<Record<string, string>>(() =>
    buildInitialFieldValues(fields, initialReport)
  );
  const [captureMethod, setCaptureMethod] = useState<InBodyCaptureMethod>(
    initialReport.captureMethod ?? 'app_ai_ocr'
  );
  const [assessedAt, setAssessedAt] = useState<string>(
    typeof initialReport.verifiedData?.assessedAt === 'string'
      ? initialReport.verifiedData.assessedAt.slice(0, 16)
      : ''
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(initialConflictMessage);
  const [isPending, startTransition] = useTransition();

  const isAmendedFlow = report.status === 'final' || report.status === 'amended';
  const failedTargets = getRetryableSyncTargets(report.syncStatus);
  const templateTitle = locale === 'ar' ? templateMeta.nameAr : templateMeta.nameEn;

  function handleFieldValueChange(key: string, value: string): void {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function handleVerifySubmit(event: React.FormEvent): void {
    event.preventDefault();
    setErrorMessage(null);
    startTransition(async () => {
      const payload: VerifyReportInput = {
        reportId: report.id,
        expectedVersion: report.version,
        captureMethod,
        assessedAt: assessedAt.trim() ? assessedAt.replace('T', ' ') : undefined,
        verifiedValues: parseSubmittedFieldValues(fields, values),
      };
      const result = isAmendedFlow ? await onAmend(payload) : await onVerifyAndSync(payload);
      if (!result.success) {
        setErrorMessage(result.error ?? copy.review.conflictBanner);
        return;
      }
      if (result.data) {
        setReport(result.data);
        setValues(buildInitialFieldValues(fields, result.data));
      }
      if (result.syncError) {
        setErrorMessage(result.syncError);
      }
    });
  }

  function handleRetryTarget(targetId: string): void {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await onRetrySyncTarget({ reportId: report.id, targetId });
      if (!result.success) {
        setErrorMessage(result.error ?? 'Retry failed');
        return;
      }
      if (result.data) {
        setReport(result.data);
      }
    });
  }

  function handleDocumentUpload(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set('reportId', report.id);
    formData.set('expectedVersion', String(report.version));
    formData.set('file', file);
    setErrorMessage(null);
    startTransition(async () => {
      const result = await onReplaceDocument(formData);
      if (result.data) {
        setReport(result.data);
        setValues(buildInitialFieldValues(fields, result.data));
      }
      if (!result.success && result.error) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="space-y-6" dir={LOCALE_CONFIG.dirByUiLocale[locale]}>
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">{copy.review.title}</h1>
          <p className="text-xs text-slate-500">
            {templateTitle} • {copy.common.versionLabel(report.version)} •{' '}
            <span className="font-semibold text-emerald-700">
              {statusLabels[report.status] ?? report.status}
            </span>
            {patientName && (
              <span className="ms-2 font-medium text-slate-700">
                • {patientName} ({patientCode || report.patientId})
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Print Report Trigger Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsPrintDialogOpen(true)}
            className="bg-white border-[#1C3B2B]/30 text-[#1C3B2B] hover:bg-emerald-50 gap-1.5 text-xs font-semibold shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{copy.review.print.printButton}</span>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href={DIAGNOSTICS_CONFIG.routes.patientInBody(report.patientId)}>
              {copy.common.backToPatient}
            </Link>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <Link href={DIAGNOSTICS_CONFIG.routes.adminReportsList}>
              {copy.common.backToReports}
            </Link>
          </Button>
        </div>
      </div>

      {/* Failure & Error Banners */}
      {report.status === 'extraction_failed' && report.extractionError && (
        <div
          role="alert"
          data-testid="extraction-failed-banner"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3"
        >
          <FileWarning className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold">{report.extractionError.code}</div>
            <div>
              {copy.extractionErrors[report.extractionError.code] ?? report.extractionError.message}
            </div>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          data-testid="review-error-banner"
          className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold">{copy.review.conflictBanner}</div>
            <div>{errorMessage}</div>
          </div>
        </div>
      )}

      {/* Three Clinical Review Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('compare')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'compare'
              ? 'bg-[#1C3B2B] text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <FileSearch className="w-4 h-4" />
          <span>{copy.review.tabs.compare}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('basic')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'basic'
              ? 'bg-[#1C3B2B] text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{copy.review.tabs.basic}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('full')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'full'
              ? 'bg-[#1C3B2B] text-white shadow-xs'
              : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
          }`}
        >
          <ListFilter className="w-4 h-4" />
          <span>{copy.review.tabs.full}</span>
        </button>
      </div>

      {/* Common Verification Metadata Bar (Capture Method & Assessed Date) */}
      <Card className="bg-stone-50/50 border-stone-200/90 shadow-2xs">
        <CardContent className="p-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="captureMethod" className="block text-xs font-semibold text-stone-700">
                {copy.review.captureMethodLabel}
              </label>
              <select
                id="captureMethod"
                value={captureMethod}
                onChange={(e) => setCaptureMethod(e.target.value as InBodyCaptureMethod)}
                className="w-full h-8 rounded-lg border border-stone-200 bg-white px-3 text-xs"
              >
                {Object.entries(copy.captureMethods).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="assessedAt" className="block text-xs font-semibold text-stone-700">
                {copy.review.assessedAtLabel}
              </label>
              <Input
                id="assessedAt"
                type="text"
                placeholder="YYYY-MM-DD HH:mm:ss"
                value={assessedAt}
                onChange={(e) => setAssessedAt(e.target.value)}
                className="h-8 text-xs font-mono bg-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── TAB 1: Document Compare (Split Screen) ── */}
      {activeTab === 'compare' && (
        <form onSubmit={handleVerifySubmit} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Physical Left: Document Inspection Viewer */}
            <Card
              data-testid="review-document-preview-card"
              className={`lg:col-span-5 h-fit shadow-xs ${isRtl ? 'lg:order-2' : 'lg:order-1'}`}
            >
              <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
                <CardTitle className="text-sm font-semibold">{copy.review.sourceDocumentTitle}</CardTitle>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{copy.review.replaceDocumentButton}</span>
                  <input
                    type="file"
                    accept={DIAGNOSTICS_CONFIG.upload.allowedMimeTypes.join(',')}
                    className="sr-only"
                    onChange={handleDocumentUpload}
                    disabled={isPending}
                  />
                </label>
              </CardHeader>
              <CardContent className="pt-4">
                {!documentProxyUrl ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                    {copy.review.noDocumentAttached}
                  </div>
                ) : documentMimeType === 'application/pdf' ? (
                  <iframe
                    src={documentProxyUrl}
                    title={copy.review.sourceDocumentTitle}
                    className="w-full h-[580px] rounded-xl border border-slate-200"
                  />
                ) : (
                  <Image
                    unoptimized
                    src={documentProxyUrl}
                    alt={copy.review.sourceDocumentTitle}
                    width={800}
                    height={1000}
                    className="w-full max-h-[580px] object-contain rounded-xl border border-slate-200 bg-slate-50"
                  />
                )}
              </CardContent>
            </Card>

            {/* Physical Right: Categorized Fields Form */}
            <div
              data-testid="review-categorized-fields-column"
              className={`lg:col-span-7 space-y-4 ${isRtl ? 'lg:order-1' : 'lg:order-2'}`}
            >
              <CategorizedFieldsEditor
                fields={fields}
                values={values}
                onChangeValue={handleFieldValueChange}
                extractedData={report.extractedData}
                gridColsClass="grid-cols-1 sm:grid-cols-2"
                locale={locale}
              />

              <div className="pt-2 flex justify-end">
                <Button type="submit" disabled={isPending} className="bg-[#1C3B2B] hover:bg-[#163023] text-white gap-2 font-bold text-xs h-9 px-5 shadow-xs cursor-pointer">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isAmendedFlow ? copy.review.amendButton : copy.review.verifyAndSyncButton}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ── TAB 2: Basic Parameters Overview ── */}
      {activeTab === 'basic' && (
        <form onSubmit={handleVerifySubmit} className="space-y-6">
          <BasicParametersPanel
            fields={fields}
            values={values}
            onChangeValue={handleFieldValueChange}
            extractedData={report.extractedData}
            locale={locale}
          />

          <div className="pt-2 flex justify-end">
            <Button type="submit" disabled={isPending} className="bg-[#1C3B2B] hover:bg-[#163023] text-white gap-2 font-bold text-xs h-9 px-5 shadow-xs cursor-pointer">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isAmendedFlow ? copy.review.amendButton : copy.review.verifyAndSyncButton}
              </span>
            </Button>
          </div>
        </form>
      )}

      {/* ── TAB 3: Full Detailed Parameters ── */}
      {activeTab === 'full' && (
        <form onSubmit={handleVerifySubmit} className="space-y-6">
          <CategorizedFieldsEditor
            fields={fields}
            values={values}
            onChangeValue={handleFieldValueChange}
            extractedData={report.extractedData}
            gridColsClass="grid-cols-1 sm:grid-cols-3"
            locale={locale}
          />

          <div className="pt-2 flex justify-end">
            <Button type="submit" disabled={isPending} className="bg-[#1C3B2B] hover:bg-[#163023] text-white gap-2 font-bold text-xs h-9 px-5 shadow-xs cursor-pointer">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isAmendedFlow ? copy.review.amendButton : copy.review.verifyAndSyncButton}
              </span>
            </Button>
          </div>
        </form>
      )}

      {/* Synchronization Status & Audit Panels (always visible below active tab) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <Card className="shadow-2xs border-stone-200">
          <CardHeader className="border-b border-slate-100 pb-3">
            <CardTitle className="text-sm font-semibold">{copy.review.syncPanelTitle}</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {Object.values(report.syncStatus).map((target) => (
              <div
                key={target.targetId}
                data-testid={`sync-target-${target.targetId}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    {syncTargetLabels[target.targetId] ?? target.targetId}
                  </div>
                  {target.error && <div className="text-rose-700">{target.error}</div>}
                  {target.externalRecordId && (
                    <div className="text-slate-500 font-mono">{target.externalRecordId}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {renderSyncStatusBadge(target, copy)}
                  {target.status === 'failed' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleRetryTarget(target.targetId)}
                      data-testid={`retry-sync-${target.targetId}`}
                      className="gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{copy.common.retry}</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {failedTargets.length > 0 && (
              <div className="text-[11px] text-rose-700">
                {copy.review.retrySyncButton}: {failedTargets.length}
              </div>
            )}
          </CardContent>
        </Card>

        {report.verificationAudit ? (
          <Card className="shadow-2xs border-stone-200">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{copy.review.auditPanelTitle}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 text-xs space-y-2">
              <div className="text-slate-600">
                {report.verificationAudit.verifiedBy.email} ({report.verificationAudit.verifiedBy.role}) •{' '}
                <span className="font-mono">{report.verificationAudit.verifiedAt}</span>
              </div>
              {report.verificationAudit.humanCorrectedFields.length > 0 && (
                <div className="text-amber-800">
                  Corrected fields: {report.verificationAudit.humanCorrectedFields.join(', ')}
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-2xs border-stone-200 flex items-center justify-center p-6 text-xs text-stone-400">
            {copy.review.subtitle}
          </Card>
        )}
      </div>

      {/* Adaptive Print Preview & Print Dialog */}
      <InBodyReportPrintDialog
        isOpen={isPrintDialogOpen}
        onClose={() => setIsPrintDialogOpen(false)}
        templateTitle={templateTitle}
        fields={fields}
        values={parseSubmittedFieldValues(fields, values)}
        assessedAt={assessedAt}
        patientName={patientName}
        patientCode={patientCode}
        patientAge={patientAge}
        patientGender={patientGender}
        verifiedBy={report.verificationAudit?.verifiedBy.email}
        locale={locale}
      />
    </div>
  );
}
