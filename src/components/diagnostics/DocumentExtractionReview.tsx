'use client';

import React, { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type { ExtractedFieldEnvelope } from '@/modules/ai/structured-extractor.types';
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

export interface DocumentExtractionReviewCopy {
  readonly common: DiagnosticsCopy['common'];
  readonly statuses: Record<string, string>;
  readonly captureMethods: Record<InBodyCaptureMethod, string>;
  readonly syncTargets: Record<string, string>;
  readonly syncStatuses: DiagnosticsCopy['syncStatuses'];
  readonly extractionErrors: DiagnosticsCopy['extractionErrors'];
  readonly review: DiagnosticsCopy['review'];
}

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
  readonly locale?: 'ar' | 'en';
  readonly copy: DocumentExtractionReviewCopy;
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

function getFieldInputStep(dataType: ServiceReportFieldDef['dataType']): string | undefined {
  if (dataType === 'integer') return '1';
  if (dataType === 'ratio') return '0.01';
  if (dataType === 'decimal' || dataType === 'percentage') return '0.1';
  return undefined;
}

function renderConfidenceBadge(
  envelope: ExtractedFieldEnvelope | undefined,
  copy: DocumentExtractionReviewCopy['review']['aiConfidenceBadge']
): React.ReactElement | null {
  if (!envelope) return null;
  const styles: Record<string, string> = {
    high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    medium: 'bg-amber-50 text-amber-800 border-amber-200',
    low: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <Badge variant="outline" className={`text-[10px] ${styles[envelope.confidence] ?? ''}`}>
      {copy[envelope.confidence]}
    </Badge>
  );
}

function renderSyncStatusBadge(
  state: TargetSyncState,
  copy: DocumentExtractionReviewCopy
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
 * Reusable split-screen document inspection, field verification, optimistic locking,
 * and multi-target sync control surface driven strictly by template field metadata.
 */
export function DocumentExtractionReview({
  report: initialReport,
  templateMeta,
  fields,
  documentProxyUrl,
  documentMimeType,
  locale = 'ar',
  copy,
  onVerifyAndSync,
  onAmend,
  onRetrySyncTarget,
  onReplaceDocument,
  initialConflictMessage = null,
}: DocumentExtractionReviewProps): React.ReactElement {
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
    <div className="space-y-6" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">{copy.review.title}</h1>
          <p className="text-xs text-slate-500">
            {templateTitle} • {copy.common.versionLabel(report.version)} •{' '}
            <span className="font-semibold text-emerald-700">
              {copy.statuses[report.status] ?? report.status}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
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
                className="w-full h-[540px] rounded-xl border border-slate-200"
              />
            ) : (
              <Image
                unoptimized
                src={documentProxyUrl}
                alt={copy.review.sourceDocumentTitle}
                width={800}
                height={1000}
                className="w-full max-h-[540px] object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{copy.review.subtitle}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="captureMethod" className="block text-xs font-medium text-slate-700">
                      {copy.review.captureMethodLabel}
                    </label>
                    <select
                      id="captureMethod"
                      value={captureMethod}
                      onChange={(e) => setCaptureMethod(e.target.value as InBodyCaptureMethod)}
                      className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                    >
                      {Object.entries(copy.captureMethods).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="assessedAt" className="block text-xs font-medium text-slate-700">
                      {copy.review.assessedAtLabel}
                    </label>
                    <Input
                      id="assessedAt"
                      type="text"
                      placeholder="YYYY-MM-DD HH:mm:ss"
                      value={assessedAt}
                      onChange={(e) => setAssessedAt(e.target.value)}
                      className="text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  {fields.map((field) => {
                    const envelope = report.extractedData?.[field.key];
                    const currentValue = values[field.key] ?? '';
                    const aiSuggested =
                      envelope?.value !== null && envelope?.value !== undefined
                        ? String(envelope.value)
                        : null;
                    const isModifiedFromAi = aiSuggested !== null && aiSuggested !== currentValue;

                    return (
                      <div key={field.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor={`field-${field.key}`} className="text-xs font-medium text-slate-700">
                            {locale === 'ar' ? field.labelAr : field.labelEn}
                            {field.unit ? ` (${field.unit})` : ''}
                            {field.required ? ' *' : ''}
                          </label>
                          {renderConfidenceBadge(envelope, copy.review.aiConfidenceBadge)}
                        </div>
                        <Input
                          id={`field-${field.key}`}
                          name={field.key}
                          type={
                            field.dataType === 'string' || field.dataType === 'enum' || field.dataType === 'date'
                              ? 'text'
                              : 'number'
                          }
                          step={getFieldInputStep(field.dataType)}
                          min={field.min}
                          max={field.max}
                          required={field.required}
                          value={currentValue}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className={
                            isModifiedFromAi
                              ? 'text-xs font-mono border-amber-400 bg-amber-50/40'
                              : 'text-xs font-mono'
                          }
                        />
                        {aiSuggested !== null && (
                          <div className="text-[11px] text-slate-500">
                            {copy.review.aiOriginalValuePrefix}{' '}
                            <span className="font-mono font-semibold">{aiSuggested}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 flex justify-end">
                  <Button type="submit" disabled={isPending} className="gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isAmendedFlow ? copy.review.amendButton : copy.review.verifyAndSyncButton}
                    </span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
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
                      {copy.syncTargets[target.targetId] ?? target.targetId}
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

          {report.verificationAudit && (
            <Card>
              <CardHeader className="border-b border-slate-100 pb-3">
                <CardTitle className="text-sm font-semibold">{copy.review.auditPanelTitle}</CardTitle>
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
          )}
        </div>
      </div>
    </div>
  );
}
