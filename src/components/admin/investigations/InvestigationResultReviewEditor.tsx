'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Plus, Sparkles, Tag, Trash2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { formatZodError } from '@/lib/validation/zod-error';
import {
  amendInvestigationResultAction,
  promoteAliasAction,
  verifyInvestigationResultAction,
} from '@/actions/investigations';
import type { ProposedClinicalAction } from '@/modules/clinical-actions/domain/clinical-action.types';
import type { InvestigationCatalogItem } from '@/modules/investigations/domain/catalog.types';
import { ImagingModalitySchema } from '@/modules/investigations/domain/investigation.enums';
import {
  VerifyInvestigationResultInputSchema,
  type DiscriminatedInvestigationPayload,
  type InvestigationResultRecord,
  type VerifyInvestigationResultInput,
} from '@/modules/investigations/domain/result.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface InvestigationResultReviewEditorProps {
  readonly locale: AdminUiLocale;
  readonly result: InvestigationResultRecord;
  readonly catalogItems: readonly InvestigationCatalogItem[];
  readonly canVerify: boolean;
  readonly canAmend: boolean;
  readonly onClinicalActionsProposed?: (actions: readonly ProposedClinicalAction[]) => void;
}

function buildInitialPayload(result: InvestigationResultRecord): DiscriminatedInvestigationPayload {
  const existing = result.verifiedPayload ?? result.extractedPayload;
  if (existing && existing.domain === result.domain) return existing;
  if (result.domain === 'imaging') {
    return {
      domain: 'imaging',
      modality: 'Ultrasound',
      bodyRegion: '',
      radiologistName: null,
      findings: '',
      conclusion: '',
    };
  }
  if (result.domain === 'other') {
    return {
      domain: 'other',
      studyTitle: '',
      operatorName: null,
      summaryFindings: '',
      conclusion: '',
    };
  }
  return {
    domain: 'laboratory',
    sampleDate: result.reportDate ?? new Date().toISOString().slice(0, 10),
    labSummaryComment: null,
    analytes: [
      {
        catalogItemId: null,
        analyteCode: 'custom_analyte',
        analyteNameEn: '',
        analyteNameAr: null,
        scalarKind: 'decimal',
        reportedValue: '',
        reportedUnit: 'mg/dL',
        numericValue: null,
        textValue: null,
        unit: 'mg/dL',
        conversionApplied: false,
        refLow: null,
        refHigh: null,
        refRangeText: null,
        labPrintedFlag: null,
        mappingStatus: 'unmapped',
        candidateCatalogIds: [],
        flag: 'unevaluated',
        flagDiscrepancy: false,
        sourceSnippet: null,
      },
    ],
  };
}

export function InvestigationResultReviewEditor({
  locale,
  result,
  catalogItems,
  canVerify,
  canAmend,
  onClinicalActionsProposed,
}: InvestigationResultReviewEditorProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const router = useRouter();
  const isVerified = result.status === 'final' || result.status === 'amended';
  const [serverError, setServerError] = useState<string | null>(null);
  const [aliasNotice, setAliasNotice] = useState<string | null>(null);

  const form = useForm<VerifyInvestigationResultInput>({
    resolver: zodResolver(
      VerifyInvestigationResultInputSchema as unknown as Parameters<typeof zodResolver>[0]
    ) as unknown as Resolver<VerifyInvestigationResultInput>,
    defaultValues: {
      resultId: result.id,
      expectedVersion: result.version,
      performingCenter: result.performingCenter ?? '',
      reportDate: result.reportDate ?? new Date().toISOString().slice(0, 10),
      payload: buildInitialPayload(result),
      amendmentReason: '',
    },
  });

  const analytesArray = useFieldArray({
    control: form.control,
    name: 'payload.analytes' as never,
  });

  const rawAnalytes = useWatch({
    control: form.control,
    name: 'payload.analytes' as never,
  }) as unknown as
    | Extract<DiscriminatedInvestigationPayload, { domain: 'laboratory' }>['analytes']
    | undefined;
  const watchedAnalytes =
    result.domain === 'laboratory' && rawAnalytes ? rawAnalytes : [];

  const handlePromoteAlias = async (index: number): Promise<void> => {
    const row = watchedAnalytes[index];
    if (!row?.catalogItemId || !row.analyteNameEn.trim()) return;
    setAliasNotice(null);
    const res = await promoteAliasAction({
      targetKind: 'catalog_item',
      targetId: row.catalogItemId,
      aliasText: row.analyteNameEn.trim(),
      locale: 'mixed',
      matchPriority: 90,
    });
    if (!res.success) {
      setServerError(res.error ?? copy.errors.invalidInput);
      return;
    }
    form.setValue(`payload.analytes.${index}.mappingStatus` as never, 'mapped_verified' as never);
    setAliasNotice(copy.review.aliasPromotedMsg);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const action = isVerified ? amendInvestigationResultAction : verifyInvestigationResultAction;
    const res = await action(values);
    if (!res.success || !res.data) {
      setServerError(res.error ?? copy.errors.invalidInput);
      return;
    }
    if (onClinicalActionsProposed) {
      onClinicalActionsProposed(res.data.proposedClinicalActions);
    }
    router.refresh();
  });

  const editable = isVerified ? canAmend : canVerify;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {result.status === 'extraction_failed' && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            {copy.review.extractionFailedBanner}
          </div>
          {result.extractionError?.message && (
            <p className="text-red-700">{result.extractionError.message}</p>
          )}
        </div>
      )}

      {serverError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {serverError.includes('Concurrent') ? copy.review.conflictErrorBanner : serverError}
        </div>
      )}

      {aliasNotice && (
        <div className="rounded-xl border border-[#1C3B2B]/20 bg-[#1C3B2B]/5 p-2.5 text-xs text-[#1C3B2B]">
          {aliasNotice}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            {copy.review.performingCenterLabel}
          </label>
          <Input {...form.register('performingCenter')} disabled={!editable} />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">{copy.review.reportDateLabel}</label>
          <Input type="date" {...form.register('reportDate')} disabled={!editable} />
        </div>
      </div>

      {result.domain === 'laboratory' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1C3B2B]">
              {copy.review.analyteColumns.name} ({watchedAnalytes.length})
            </span>
            {editable && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  analytesArray.append({
                    catalogItemId: null,
                    analyteCode: `analyte_${analytesArray.fields.length + 1}`,
                    analyteNameEn: '',
                    analyteNameAr: null,
                    scalarKind: 'decimal',
                    reportedValue: '',
                    reportedUnit: 'mg/dL',
                    numericValue: null,
                    textValue: null,
                    unit: 'mg/dL',
                    conversionApplied: false,
                    refLow: null,
                    refHigh: null,
                    refRangeText: null,
                    labPrintedFlag: null,
                    mappingStatus: 'unmapped',
                    candidateCatalogIds: [],
                    flag: 'unevaluated',
                    flagDiscrepancy: false,
                    sourceSnippet: null,
                  })
                }
              >
                <Plus className="w-3.5 h-3.5 me-1" />
                {isAr ? 'إضافة معيار' : 'Add Analyte'}
              </Button>
            )}
          </div>

          <div className="space-y-2.5">
            {analytesArray.fields.map((field, index) => {
              const row = watchedAnalytes[index];
              const isUnitMismatch = row?.flag === 'unit_mismatch';
              const isAmbiguous = row?.mappingStatus === 'ambiguous';
              return (
                <div
                  key={field.id}
                  className={`rounded-xl border p-3 space-y-2 ${
                    isUnitMismatch
                      ? 'border-amber-400 bg-amber-50/40'
                      : row?.flag === 'critical'
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <Input
                      disabled={!editable}
                      placeholder={copy.review.analyteColumns.name}
                      {...form.register(`payload.analytes.${index}.analyteNameEn` as never)}
                    />
                    <Input
                      disabled={!editable}
                      placeholder={copy.review.analyteColumns.value}
                      {...form.register(`payload.analytes.${index}.reportedValue` as never)}
                    />
                    <Input
                      disabled={!editable}
                      placeholder={copy.review.analyteColumns.unit}
                      {...form.register(`payload.analytes.${index}.reportedUnit` as never)}
                    />
                    <Input
                      disabled={!editable}
                      placeholder={copy.review.analyteColumns.refRange}
                      {...form.register(`payload.analytes.${index}.refRangeText` as never)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row?.flag && (
                        <Badge
                          variant={
                            row.flag === 'critical'
                              ? 'destructive'
                              : row.flag === 'normal'
                                ? 'default'
                                : 'secondary'
                          }
                        >
                          {copy.flags[row.flag]}
                        </Badge>
                      )}
                      {row?.conversionApplied && (
                        <Badge variant="outline" className="text-[11px] border-[#C59B48]/50">
                          {row.numericValue} {row.unit}
                        </Badge>
                      )}
                      {row?.flagDiscrepancy && (
                        <Badge variant="outline" className="border-amber-400 text-amber-800">
                          {copy.review.flagDiscrepancyNote}
                        </Badge>
                      )}
                      {row?.mappingStatus && (
                        <Badge variant={isAmbiguous ? 'destructive' : 'outline'}>
                          {copy.mappingStatuses[row.mappingStatus]}
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        disabled={!editable}
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs max-w-44"
                        {...form.register(`payload.analytes.${index}.catalogItemId` as never)}
                      >
                        <option value="">{isAr ? '-- ربط بالكتالوج --' : '-- Catalog Match --'}</option>
                        {catalogItems
                          .filter((c) => c.domain === 'laboratory')
                          .slice(0, 100)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {isAr ? item.nameAr : item.nameEn}
                            </option>
                          ))}
                      </select>

                      {editable && row?.catalogItemId && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handlePromoteAlias(index)}
                          title={copy.review.promoteAliasBtn}
                        >
                          <Tag className="w-3.5 h-3.5 text-[#C59B48]" />
                        </Button>
                      )}

                      {editable && analytesArray.fields.length > 1 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => analytesArray.remove(index)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {isUnitMismatch && (
                    <p className="text-[11px] text-amber-800">{copy.review.unitMismatchWarning}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {result.domain === 'imaging' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              disabled={!editable}
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              {...form.register('payload.modality' as never)}
            >
              {ImagingModalitySchema.options.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </select>
            <Input
              disabled={!editable}
              placeholder={copy.review.imagingFields.bodyRegion}
              {...form.register('payload.bodyRegion' as never)}
            />
            <Input
              disabled={!editable}
              placeholder={copy.review.imagingFields.radiologistName}
              {...form.register('payload.radiologistName' as never)}
            />
          </div>
          <Textarea
            disabled={!editable}
            rows={4}
            placeholder={copy.review.imagingFields.findings}
            {...form.register('payload.findings' as never)}
          />
          <Textarea
            disabled={!editable}
            rows={2}
            placeholder={copy.review.imagingFields.conclusion}
            {...form.register('payload.conclusion' as never)}
          />
        </div>
      )}

      {result.domain === 'other' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Input
              disabled={!editable}
              placeholder={copy.review.otherFields.studyTitle}
              {...form.register('payload.studyTitle' as never)}
            />
            <Input
              disabled={!editable}
              placeholder={copy.review.otherFields.operatorName}
              {...form.register('payload.operatorName' as never)}
            />
          </div>
          <Textarea
            disabled={!editable}
            rows={4}
            placeholder={copy.review.otherFields.summaryFindings}
            {...form.register('payload.summaryFindings' as never)}
          />
          <Textarea
            disabled={!editable}
            rows={2}
            placeholder={copy.review.otherFields.conclusion}
            {...form.register('payload.conclusion' as never)}
          />
        </div>
      )}

      {isVerified && editable && (
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">
            {copy.review.amendmentReasonLabel}
          </label>
          <Input {...form.register('amendmentReason')} />
        </div>
      )}

      {Object.keys(form.formState.errors).length > 0 && (
        <p className="text-xs text-red-600">{formatZodError(form.formState.errors)}</p>
      )}

      {editable && (
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
          >
            {isVerified ? (
              <>
                <Sparkles className="w-4 h-4 me-2 text-[#C59B48]" />
                {copy.review.amendBtn}
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 me-2 text-[#C59B48]" />
                {copy.review.verifyAndSignOffBtn}
              </>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
