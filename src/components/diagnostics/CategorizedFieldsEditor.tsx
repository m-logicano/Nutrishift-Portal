'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { ExtractedFieldEnvelope } from '@/modules/ai/structured-extractor.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import {
  groupAndSortFieldsByCategory,
  type CategorizedFieldsGroup,
} from '@/modules/service-reports/domain/metric-category.registry';
import { BilingualFieldLabel } from '@/components/admin/patients/inbody/BilingualFieldLabel';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export interface CategorizedFieldsEditorProps {
  readonly fields: readonly ServiceReportFieldDef[];
  readonly values: Readonly<Record<string, string>>;
  readonly onChangeValue: (key: string, value: string) => void;
  readonly extractedData?: Readonly<Record<string, ExtractedFieldEnvelope>> | null;
  readonly gridColsClass?: string;
  readonly locale?: AdminUiLocale;
}

function getFieldInputStep(dataType: ServiceReportFieldDef['dataType']): string | undefined {
  if (dataType === 'integer') return '1';
  if (dataType === 'ratio') return '0.01';
  if (dataType === 'decimal' || dataType === 'percentage') return '0.1';
  return undefined;
}

export function CategorizedFieldsEditor({
  fields,
  values,
  onChangeValue,
  extractedData,
  gridColsClass = 'grid-cols-1 sm:grid-cols-2',
  locale = 'ar',
}: CategorizedFieldsEditorProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const bCopy = copy.patientInBody.bilingualMetrics;
  const infoCopy = copy.patientInBody.metricInterpretations;
  const groupsCopy = copy.patientInBody.groups;

  const categorizedGroups: CategorizedFieldsGroup[] = groupAndSortFieldsByCategory(fields);

  return (
    <div className="space-y-4">
      {categorizedGroups.map((group) => {
        const Icon = group.style.icon;
        let groupTitle: string = group.style.key;
        let groupSubtitle = '';

        if (group.category === 'basic_measurements') {
          groupTitle = groupsCopy.measurements;
          groupSubtitle = groupsCopy.measurementsSub;
        } else if (group.category === 'muscles_data') {
          groupTitle = groupsCopy.musclesData;
          groupSubtitle = groupsCopy.musclesDataSub;
        } else if (group.category === 'fats_data') {
          groupTitle = groupsCopy.fatsData;
          groupSubtitle = groupsCopy.fatsDataSub;
        } else if (group.category === 'metabolism_score') {
          groupTitle = groupsCopy.metabolismAndScore;
          groupSubtitle = groupsCopy.metabolismAndScoreSub;
        } else if (group.category === 'segmental_symmetry') {
          groupTitle = groupsCopy.symmetryAnalysis;
          groupSubtitle = groupsCopy.symmetryAnalysisSub;
        } else if (group.category === 'notes_metadata') {
          groupTitle = groupsCopy.notesMetadata;
          groupSubtitle = groupsCopy.notesMetadataSub;
        }

        return (
          <div
            key={group.category}
            className={`rounded-xl border ${group.style.cardBorder} ${group.style.cardBg} p-3.5 space-y-3 shadow-2xs`}
          >
            {/* Group Header */}
            <div className={`flex items-center justify-between border-b ${group.style.headerBorder} pb-2`}>
              <div className="flex items-center gap-2">
                <div
                  className={`flex items-center justify-center w-6 h-6 rounded-md ${group.style.iconBg} ${group.style.iconText} shrink-0`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className={`text-xs font-bold ${group.style.titleText}`}>{groupTitle}</span>
              </div>
              {groupSubtitle && (
                <span className={`text-[10px] ${group.style.subText} font-medium`}>
                  {groupSubtitle}
                </span>
              )}
            </div>

            {/* Fields Grid */}
            <div className={`grid ${gridColsClass} gap-3 text-xs`}>
              {group.fields.map((field) => {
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
                  <div key={field.key} className="space-y-1 bg-white/70 rounded-lg p-2 border border-white">
                    <div className="flex items-start justify-between gap-1.5">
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
                        onChange={(e) => onChangeValue(field.key, e.target.value)}
                        className={`h-8 font-mono text-xs ${
                          isModifiedFromAi
                            ? 'border-amber-400 bg-amber-50/50'
                            : 'bg-white'
                        }`}
                      />
                      {field.unit && (
                        <span className="absolute end-2.5 top-2 text-[10px] text-stone-400 font-medium pointer-events-none">
                          {field.unit}
                        </span>
                      )}
                    </div>

                    {aiSuggested !== null && (
                      <div className="text-[10px] text-stone-500 pt-0.5">
                        {copy.review.aiOriginalValuePrefix}{' '}
                        <span className="font-mono font-semibold text-stone-700">{aiSuggested}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
