'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { ExtractedFieldEnvelope } from '@/modules/ai/structured-extractor.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import { isBasicParameter } from '@/modules/service-reports/domain/metric-category.registry';
import { BilingualFieldLabel } from '@/components/admin/patients/inbody/BilingualFieldLabel';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export interface BasicParametersPanelProps {
  readonly fields: readonly ServiceReportFieldDef[];
  readonly values: Readonly<Record<string, string>>;
  readonly onChangeValue: (key: string, value: string) => void;
  readonly extractedData?: Readonly<Record<string, ExtractedFieldEnvelope>> | null;
  readonly locale?: AdminUiLocale;
}

function getFieldInputStep(dataType: ServiceReportFieldDef['dataType']): string | undefined {
  if (dataType === 'integer') return '1';
  if (dataType === 'ratio') return '0.01';
  if (dataType === 'decimal' || dataType === 'percentage') return '0.1';
  return undefined;
}

export function BasicParametersPanel({
  fields,
  values,
  onChangeValue,
  extractedData,
  locale = 'ar',
}: BasicParametersPanelProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const bCopy = copy.patientInBody.bilingualMetrics;
  const infoCopy = copy.patientInBody.metricInterpretations;

  // Filter basic fields and order them canonically (bfmKg before pbf)
  const basicSortOrder: Record<string, number> = {
    weightKg: 1,
    heightCm: 2,
    bmi: 3,
    bfmKg: 4,
    pbf: 5,
    smmKg: 6,
    visceralFatLevel: 7,
    inbodyScore: 8,
    bmrKcal: 9,
  };

  const basicFields = fields
    .filter((f) => isBasicParameter(f))
    .sort((a, b) => {
      const orderA = basicSortOrder[a.key] ?? 99;
      const orderB = basicSortOrder[b.key] ?? 99;
      return orderA - orderB;
    });

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-stone-200/90 bg-gradient-to-r from-stone-50 via-white to-stone-50 p-4">
        <h3 className="text-sm font-bold text-stone-900">{copy.review.basicOverviewTitle}</h3>
        <p className="text-xs text-stone-500 mt-0.5">{copy.review.basicOverviewSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {basicFields.map((field) => {
          const envelope = extractedData?.[field.key];
          const currentValue = values[field.key] ?? '';
          const aiSuggested =
            envelope?.value !== null && envelope?.value !== undefined
              ? String(envelope.value)
              : null;
          const isModifiedFromAi = aiSuggested !== null && aiSuggested !== currentValue;

          const bMetric = bCopy[field.key as keyof typeof bCopy];
          const primary = bMetric?.primary ?? (locale === 'ar' ? field.labelAr : field.labelEn);
          const secondary = bMetric?.secondary ?? (locale === 'ar' ? field.labelEn : field.labelAr);
          const info = infoCopy[field.key as keyof typeof infoCopy];

          return (
            <div
              key={field.key}
              className="rounded-xl border border-stone-200/90 bg-white p-3.5 shadow-2xs hover:border-[#1C3B2B]/40 transition-colors space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <BilingualFieldLabel
                  primary={primary}
                  secondary={secondary}
                  required={field.required}
                  info={info}
                />
                {envelope && (
                  <Badge
                    variant="outline"
                    className={`text-[9px] shrink-0 ${
                      envelope.confidence === 'high'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : envelope.confidence === 'low'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {copy.review.aiConfidenceBadge[envelope.confidence]}
                  </Badge>
                )}
              </div>

              <div className="relative">
                <Input
                  id={`basic-${field.key}`}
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
                  onChange={(e) => onChangeValue(field.key, e.target.value)}
                  className={`h-9 font-mono font-bold text-sm ${
                    isModifiedFromAi
                      ? 'border-amber-400 bg-amber-50/40 text-stone-900'
                      : 'bg-stone-50/50 text-stone-900'
                  }`}
                />
                {field.unit && (
                  <span className="absolute end-3 top-2.5 text-xs text-stone-400 font-medium pointer-events-none">
                    {field.unit}
                  </span>
                )}
              </div>

              {aiSuggested !== null && (
                <div className="text-[11px] text-stone-500 pt-0.5">
                  {copy.review.aiOriginalValuePrefix}{' '}
                  <span className="font-mono font-semibold text-stone-800">{aiSuggested}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
