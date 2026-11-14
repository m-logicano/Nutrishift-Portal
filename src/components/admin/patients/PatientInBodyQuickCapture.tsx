'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Calculator, FilePlus2, Upload } from 'lucide-react';
import {
  createServiceReportAction,
  submitHardwareLcdMetricsAction,
  uploadReportDocumentAndExtractAction,
} from '@/actions/service-reports';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { diagnosticsCopyAr } from '@/copy/diagnostics.ar';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type {
  InBodyCaptureMethod,
  ServiceBillingSource,
} from '@/modules/service-reports/domain/service-report.types';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export interface PatientInBodyQuickCaptureProps {
  readonly patientId: string;
  readonly serviceCode?: string;
  readonly copy?: DiagnosticsCopy;
}

interface LcdFormValues {
  weightKg: string;
  pbf: string;
  smmKg: string;
  visceralFatLevel: string;
  heightCm: string;
}

const INITIAL_LCD_VALUES: LcdFormValues = {
  weightKg: '',
  pbf: '',
  smmKg: '',
  visceralFatLevel: '',
  heightCm: '',
};

/**
 * Interactive quick-capture trigger on the patient InBody ledger allowing clinicians
 * to launch AI OCR upload, H30 4-reading LCD derivation, or manual full worksheet entry.
 */
export function PatientInBodyQuickCapture({
  patientId,
  serviceCode = DIAGNOSTICS_CONFIG.inbody.defaultServiceCode,
  copy = diagnosticsCopyAr,
}: PatientInBodyQuickCaptureProps): React.ReactElement {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<InBodyCaptureMethod>('hardware_lcd_derived');
  const [billingSource, setBillingSource] = useState<ServiceBillingSource>('direct_clinical');
  const [lcd, setLcd] = useState<LcdFormValues>(INITIAL_LCD_VALUES);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const qCopy = copy.patientInBody.quickCapture;
  const mCopy = copy.patientInBody.metrics;

  function handleLcdChange(field: keyof LcdFormValues, value: string): void {
    setLcd((prev) => ({ ...prev, [field]: value }));
  }

  function handleLcdSubmit(e: React.FormEvent): void {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const created = await createServiceReportAction({
        patientId,
        serviceCode,
        billingSource,
      });
      if (!created.success || !created.data) {
        setErrorMsg(created.error ?? copy.extractionErrors.UNEXPECTED_ERROR);
        return;
      }

      const lcdResult = await submitHardwareLcdMetricsAction({
        reportId: created.data.id,
        expectedVersion: created.data.version,
        lcdInput: {
          weightKg: Number(lcd.weightKg),
          pbf: Number(lcd.pbf),
          smmKg: Number(lcd.smmKg),
          visceralFatLevel: Number(lcd.visceralFatLevel),
          heightCm: lcd.heightCm.trim() ? Number(lcd.heightCm) : undefined,
        },
      });
      if (!lcdResult.success || !lcdResult.data) {
        setErrorMsg(lcdResult.error ?? copy.extractionErrors.UNEXPECTED_ERROR);
        return;
      }
      router.push(DIAGNOSTICS_CONFIG.routes.adminReportReview(lcdResult.data.id));
    });
  }

  function handleUploadSubmit(e: React.FormEvent): void {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg(qCopy.selectFilePrompt);
      return;
    }
    setErrorMsg(null);
    startTransition(async () => {
      const created = await createServiceReportAction({
        patientId,
        serviceCode,
        billingSource,
        awaitingDocument: true,
      });
      if (!created.success || !created.data) {
        setErrorMsg(created.error ?? copy.extractionErrors.UNEXPECTED_ERROR);
        return;
      }
      const fd = new FormData();
      fd.set('reportId', created.data.id);
      fd.set('expectedVersion', String(created.data.version));
      fd.set('file', selectedFile);
      await uploadReportDocumentAndExtractAction(fd);
      router.push(DIAGNOSTICS_CONFIG.routes.adminReportReview(created.data.id));
    });
  }

  function handleManualStart(): void {
    setErrorMsg(null);
    startTransition(async () => {
      const created = await createServiceReportAction({
        patientId,
        serviceCode,
        billingSource,
      });
      if (!created.success || !created.data) {
        setErrorMsg(created.error ?? copy.extractionErrors.UNEXPECTED_ERROR);
        return;
      }
      router.push(DIAGNOSTICS_CONFIG.routes.adminReportReview(created.data.id));
    });
  }

  return (
    <Card>
      <CardHeader className="border-b border-slate-100 pb-3">
        <CardTitle className="text-base text-slate-900 flex items-center justify-between gap-2 flex-wrap">
          <span className="flex items-center gap-2">
            <FilePlus2 className="w-5 h-5 text-emerald-600" />
            {qCopy.title}
          </span>
          <div className="flex items-center gap-2">
            <label htmlFor="quick-billing-source" className="text-xs font-normal text-slate-600">
              {qCopy.billingSourceLabel}:
            </label>
            <select
              id="quick-billing-source"
              value={billingSource}
              onChange={(e) => setBillingSource(e.target.value as ServiceBillingSource)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-normal"
            >
              {Object.entries(copy.billingSources).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">{qCopy.subtitle}</p>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={mode === 'hardware_lcd_derived' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('hardware_lcd_derived')}
          >
            <Calculator className="w-3.5 h-3.5" />
            {qCopy.modeLcd}
          </Button>
          <Button
            type="button"
            variant={mode === 'app_ai_ocr' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('app_ai_ocr')}
          >
            <Upload className="w-3.5 h-3.5" />
            {qCopy.modeUpload}
          </Button>
          <Button
            type="button"
            variant={mode === 'manual_full' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('manual_full')}
          >
            {qCopy.modeManual}
          </Button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {mode === 'hardware_lcd_derived' && (
          <form onSubmit={handleLcdSubmit} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div className="space-y-1">
              <label htmlFor="lcd-weight" className="block text-xs font-medium text-slate-700">
                {mCopy.weightKg} *
              </label>
              <Input
                id="lcd-weight"
                type="number"
                step="0.01"
                required
                value={lcd.weightKg}
                onChange={(e) => handleLcdChange('weightKg', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lcd-pbf" className="block text-xs font-medium text-slate-700">
                {mCopy.pbf} *
              </label>
              <Input
                id="lcd-pbf"
                type="number"
                step="0.01"
                required
                value={lcd.pbf}
                onChange={(e) => handleLcdChange('pbf', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lcd-smm" className="block text-xs font-medium text-slate-700">
                {mCopy.smmKg} *
              </label>
              <Input
                id="lcd-smm"
                type="number"
                step="0.01"
                required
                value={lcd.smmKg}
                onChange={(e) => handleLcdChange('smmKg', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lcd-visceral" className="block text-xs font-medium text-slate-700">
                {mCopy.visceralFatLevel} *
              </label>
              <Input
                id="lcd-visceral"
                type="number"
                step="1"
                required
                value={lcd.visceralFatLevel}
                onChange={(e) => handleLcdChange('visceralFatLevel', e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lcd-height" className="block text-xs font-medium text-slate-700">
                {qCopy.heightOptionalLabel}
              </label>
              <Input
                id="lcd-height"
                type="number"
                step="0.1"
                value={lcd.heightCm}
                onChange={(e) => handleLcdChange('heightCm', e.target.value)}
              />
            </div>
            <div className="sm:col-span-5 flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending ? qCopy.submittingLabel : qCopy.submitLcdButton}
              </Button>
            </div>
          </form>
        )}

        {mode === 'app_ai_ocr' && (
          <form onSubmit={handleUploadSubmit} className="flex flex-wrap items-center gap-3">
            <Input
              type="file"
              accept={DIAGNOSTICS_CONFIG.upload.allowedMimeTypes.join(',')}
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="max-w-sm text-xs"
            />
            <Button type="submit" disabled={isPending}>
              {isPending ? qCopy.submittingLabel : qCopy.submitUploadButton}
            </Button>
          </form>
        )}

        {mode === 'manual_full' && (
          <div>
            <Button type="button" onClick={handleManualStart} disabled={isPending}>
              {isPending ? qCopy.submittingLabel : qCopy.submitManualButton}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
