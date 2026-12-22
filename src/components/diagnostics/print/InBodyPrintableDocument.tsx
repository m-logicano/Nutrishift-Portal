'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import {
  groupAndSortFieldsByCategory,
  type CategorizedFieldsGroup,
} from '@/modules/service-reports/domain/metric-category.registry';
import {
  formatInBodyMetricValue,
  resolveMetricGroupCopy,
  SYMMETRY_FIELD_KEYS,
} from '@/lib/diagnostics/inbody-display';
import type { PrintPaperFormat, ThermalWidthMm } from './print-page-rules';

export type { PrintPaperFormat, ThermalWidthMm };

export interface InBodyPrintableDocumentProps {
  readonly templateTitle: string;
  readonly fields: readonly ServiceReportFieldDef[];
  readonly values: Readonly<Record<string, unknown>>;
  readonly assessedAt: string;
  readonly patientName?: string | null;
  readonly patientCode?: string | null;
  readonly patientAge?: number | null;
  readonly patientGender?: string | null;
  readonly verifiedBy?: string | null;
  readonly format?: PrintPaperFormat;
  readonly thermalWidthMm?: ThermalWidthMm;
  readonly locale?: AdminUiLocale;
}

function resolveGroupTitle(
  category: CategorizedFieldsGroup['category'],
  groupsCopy: DiagnosticsCopy['patientInBody']['groups']
): string {
  return resolveMetricGroupCopy(category, groupsCopy).title;
}

function formatMetricValue(
  key: string,
  values: Readonly<Record<string, unknown>>,
  copy: DiagnosticsCopy
): string {
  return formatInBodyMetricValue(key, values[key], copy, '-');
}

function formatGenderLabel(
  gender: string | null | undefined,
  pCopy: DiagnosticsCopy['review']['print']
): string {
  if (!gender) return '';
  return gender === 'Male' ? pCopy.genderMale : pCopy.genderFemale;
}

interface ResolvedDocumentProps {
  readonly templateTitle: string;
  readonly categorizedGroups: readonly CategorizedFieldsGroup[];
  readonly values: Readonly<Record<string, unknown>>;
  readonly assessedAt: string;
  readonly patientName: string;
  readonly patientCode: string;
  readonly patientAge?: number | null;
  readonly patientGender?: string | null;
  readonly verifiedBy?: string | null;
  readonly locale: AdminUiLocale;
  readonly copy: DiagnosticsCopy;
}

function ThermalReceiptDocument({
  templateTitle,
  categorizedGroups,
  values,
  assessedAt,
  patientName,
  patientCode,
  patientAge,
  patientGender,
  verifiedBy,
  thermalWidthMm,
  locale,
  copy,
}: ResolvedDocumentProps & { readonly thermalWidthMm: ThermalWidthMm }): React.ReactElement {
  const pCopy = copy.review.print;
  const bCopy = copy.patientInBody.bilingualMetrics;
  const groupsCopy = copy.patientInBody.groups;
  const genderLabel = formatGenderLabel(patientGender, pCopy);

  return (
    <div
      dir={locale === 'en' ? 'ltr' : 'rtl'}
      data-thermal-width={String(thermalWidthMm)}
      className="inbody-print-thermal bg-white text-black font-sans text-[length:var(--thermal-body-size)] leading-snug"
    >
      {/* Header */}
      <div className="text-center pb-2 border-b-2 border-dashed border-black">
        <div className="font-extrabold text-[length:var(--thermal-title-size)] tracking-tight text-black">
          {pCopy.clinicHeader}
        </div>
        <div className="text-[length:var(--thermal-sub-size)] uppercase tracking-wider text-stone-700">
          {pCopy.clinicSub}
        </div>
        <div className="text-[length:var(--thermal-template-size)] font-bold mt-1 text-black">
          {templateTitle}
        </div>
      </div>

      {/* Patient Details */}
      <div className="py-2 border-b border-dashed border-black space-y-1 text-[length:var(--thermal-row-size)]">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-stone-700 shrink-0">{pCopy.patientLabel}:</span>
          <span className="font-bold text-black text-end min-w-0 break-words">{patientName}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-stone-700 shrink-0">{pCopy.patientCodeLabel}:</span>
          <span dir="ltr" className="font-mono font-semibold tabular-nums text-black shrink-0">
            {patientCode}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-stone-700 shrink-0">{pCopy.assessedAtLabel}:</span>
          <span dir="ltr" className="font-mono tabular-nums text-black shrink-0">
            {assessedAt || '-'}
          </span>
        </div>
        {(patientAge || genderLabel) && (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-stone-700 shrink-0">{pCopy.demographicsLabel}:</span>
            <span className="text-black font-medium">
              {patientAge ? `${patientAge} ${pCopy.ageUnit}` : ''}
              {patientAge && genderLabel ? ' • ' : ''}
              {genderLabel}
            </span>
          </div>
        )}
      </div>

      {/* Categorized Metrics */}
      {categorizedGroups
        .filter((g) => g.category !== 'notes_metadata')
        .map((group) => {
          const groupTitle = resolveGroupTitle(group.category, groupsCopy);
          return (
            <div
              key={group.category}
              data-thermal-group={group.category}
              className="py-1.5 border-b border-dashed border-black"
            >
              <div className="font-bold text-[length:var(--thermal-row-size)] text-black border-b border-black pb-0.5 mb-1.5">
                {groupTitle}
              </div>
              <div className="space-y-1 text-[length:var(--thermal-row-size)]">
                {group.fields.map((f) => {
                  const bMetric = bCopy[f.key as keyof typeof bCopy];
                  const label = bMetric?.primary ?? (locale === 'en' ? f.labelEn : f.labelAr);
                  const val = formatMetricValue(f.key, values, copy);
                  const isTextSymmetry = SYMMETRY_FIELD_KEYS.has(f.key) && val !== '-';

                  return (
                    <div key={f.key} className="flex items-baseline justify-between gap-2 py-0.5">
                      <span className="text-black min-w-0 leading-snug">{label}</span>
                      {isTextSymmetry ? (
                        <span className="font-bold text-black shrink-0 text-end">{val}</span>
                      ) : (
                        <span
                          dir="ltr"
                          className="font-bold font-mono tabular-nums shrink-0 whitespace-nowrap text-black"
                        >
                          {val}
                          {f.unit ? ` ${f.unit}` : ''}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

      {/* Footer */}
      <div className="pt-2 text-center text-[length:var(--thermal-footer-size)] space-y-1 text-black">
        {verifiedBy && (
          <div>
            {pCopy.verifiedByLabel}: {verifiedBy}
          </div>
        )}
        <div className="border-t border-dashed border-black pt-1 font-medium">
          {pCopy.verifiedCert}
        </div>
        <div className="text-[length:var(--thermal-brand-size)] text-stone-600 font-mono">
          {pCopy.thermalFooterBrand}
        </div>
      </div>
    </div>
  );
}

function StandardSheetDocument({
  templateTitle,
  categorizedGroups,
  values,
  assessedAt,
  patientName,
  patientCode,
  patientAge,
  patientGender,
  verifiedBy,
  format,
  locale,
  copy,
}: ResolvedDocumentProps & { readonly format: 'a4' | 'a5' }): React.ReactElement {
  const isA5 = format === 'a5';
  const pCopy = copy.review.print;
  const bCopy = copy.patientInBody.bilingualMetrics;
  const infoCopy = copy.patientInBody.metricInterpretations;
  const groupsCopy = copy.patientInBody.groups;
  const genderLabel = formatGenderLabel(patientGender, pCopy);
  const hasInBodyScore = categorizedGroups.some((g) =>
    g.fields.some((f) => f.key === 'inbodyScore')
  );

  return (
    <div
      dir={locale === 'en' ? 'ltr' : 'rtl'}
      className={`${
        isA5 ? 'inbody-print-a5 text-xs p-5' : 'inbody-print-a4 text-sm p-6'
      } print:p-0 bg-white text-slate-900 mx-auto space-y-4`}
    >
      {/* Official Medical Letterhead */}
      <div className="flex items-center justify-between pb-3 border-b-2 border-[#1C3B2B]">
        <div className="space-y-0.5">
          <h1 className="text-base font-extrabold text-[#1C3B2B] tracking-tight">
            {pCopy.clinicHeader}
          </h1>
          <p className="text-[11px] text-stone-500 font-medium">{pCopy.clinicSub}</p>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200 mt-1">
            <span>{templateTitle}</span>
          </div>
        </div>

        <div className="text-end text-[11px] text-slate-600 space-y-0.5">
          <div>
            <span className="text-slate-400">{pCopy.assessedAtLabel}:</span>{' '}
            <span className="font-semibold text-slate-900">{assessedAt || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400">{pCopy.patientCodeLabel}:</span>{' '}
            <span className="font-mono font-bold text-slate-900">{patientCode}</span>
          </div>
          {verifiedBy && (
            <div>
              <span className="text-slate-400">{pCopy.verifiedByLabel}:</span>{' '}
              <span className="font-medium text-emerald-800">{verifiedBy}</span>
            </div>
          )}
        </div>
      </div>

      {/* Patient Banner */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-stone-500">{pCopy.patientLabel}:</span>{' '}
          <span className="font-bold text-stone-900 text-sm">{patientName}</span>
        </div>
        <div className="flex items-center gap-4 text-stone-700">
          {patientAge && (
            <div>
              <span className="font-semibold">
                {patientAge} {pCopy.ageUnit}
              </span>
            </div>
          )}
          {genderLabel && (
            <div>
              <span className="font-semibold">{genderLabel}</span>
            </div>
          )}
          {Boolean(values.heightCm) && (
            <div>
              <span className="font-semibold">{String(values.heightCm)} cm</span>
            </div>
          )}
          {Boolean(values.weightKg) && (
            <div>
              <span className="font-semibold">{String(values.weightKg)} kg</span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-2.5 text-center">
          <div className="text-[10px] text-sky-800 font-medium">{bCopy.bmi.primary}</div>
          <div className="text-base font-extrabold text-sky-950 font-mono mt-0.5">
            {formatMetricValue('bmi', values, copy)}{' '}
            <span className="text-[10px] font-normal">kg/m²</span>
          </div>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-2.5 text-center">
          <div className="text-[10px] text-amber-800 font-medium">{bCopy.bfmKg.primary}</div>
          <div className="text-base font-extrabold text-amber-950 font-mono mt-0.5">
            {formatMetricValue('bfmKg', values, copy)}{' '}
            <span className="text-[10px] font-normal">kg</span>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5 text-center">
          <div className="text-[10px] text-emerald-800 font-medium">{bCopy.smmKg.primary}</div>
          <div className="text-base font-extrabold text-emerald-950 font-mono mt-0.5">
            {formatMetricValue('smmKg', values, copy)}{' '}
            <span className="text-[10px] font-normal">kg</span>
          </div>
        </div>

        <div className="rounded-lg border border-purple-200 bg-purple-50/40 p-2.5 text-center">
          <div className="text-[10px] text-purple-800 font-medium">
            {hasInBodyScore ? bCopy.inbodyScore.primary : bCopy.visceralFatLevel.primary}
          </div>
          <div className="text-base font-extrabold text-purple-950 font-mono mt-0.5">
            {formatMetricValue(hasInBodyScore ? 'inbodyScore' : 'visceralFatLevel', values, copy)}{' '}
            <span className="text-[10px] font-normal">
              {hasInBodyScore ? '/100' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Categorized Detailed Tables */}
      <div className="space-y-3">
        {categorizedGroups
          .filter((g) => g.category !== 'notes_metadata')
          .map((group) => {
            const groupTitle = resolveGroupTitle(group.category, groupsCopy);
            return (
              <div key={group.category} className="rounded-xl border border-stone-200 overflow-hidden">
                <div
                  className={`px-3 py-1.5 font-bold text-xs ${group.style.cardBg} ${group.style.titleText} border-b border-stone-200 flex items-center justify-between`}
                >
                  <span>{groupTitle}</span>
                  <span className="text-[10px] font-normal text-stone-500">
                    {group.fields.length}
                  </span>
                </div>
                <table className="w-full text-start text-xs">
                  <thead className="bg-stone-50 border-b border-stone-200 text-[11px] text-stone-600">
                    <tr>
                      <th className="py-1 px-3 text-start">{pCopy.bodyCompTitle}</th>
                      <th className="py-1 px-3 text-center">{pCopy.measuredValueLabel}</th>
                      <th className="py-1 px-3 text-center">Unit</th>
                      <th className="py-1 px-3 text-start">{pCopy.normalRangeLabel}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {group.fields.map((f) => {
                      const bMetric = bCopy[f.key as keyof typeof bCopy];
                      const label = bMetric?.primary ?? (locale === 'en' ? f.labelEn : f.labelAr);
                      const subLabel =
                        bMetric?.secondary ?? (locale === 'en' ? f.labelAr : f.labelEn);
                      const refInfo =
                        infoCopy[f.key as keyof typeof infoCopy]?.normalRange ?? '-';
                      const val = formatMetricValue(f.key, values, copy);

                      return (
                        <tr key={f.key} className="hover:bg-stone-50/50">
                          <td className="py-1.5 px-3">
                            <div className="font-semibold text-stone-900">{label}</div>
                            <div className="text-[10px] text-stone-400 font-sans">{subLabel}</div>
                          </td>
                          <td className="py-1.5 px-3 text-center font-bold font-mono text-emerald-950">
                            {val}
                          </td>
                          <td className="py-1.5 px-3 text-center text-stone-500 text-[11px]">
                            {f.unit ?? '-'}
                          </td>
                          <td className="py-1.5 px-3 text-stone-600 text-[11px] leading-tight">
                            {refInfo}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })}
      </div>

      {/* Recommendations & Signature Block */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-200">
        <div className="rounded-xl border border-stone-200 p-3 space-y-1 bg-stone-50/30">
          <div className="font-bold text-xs text-stone-900">{pCopy.notesLabel}:</div>
          <p className="text-[11px] text-stone-600 leading-relaxed min-h-[40px]">
            {values.notes ? String(values.notes) : '-'}
          </p>
        </div>

        <div className="flex flex-col justify-between items-end border border-stone-200 rounded-xl p-3 text-xs">
          <div className="text-stone-500 font-medium">{pCopy.signatureLabel}</div>
          <div className="pt-6 border-b border-stone-400 w-36 text-center font-mono text-[10px] text-stone-400">
            {verifiedBy || '-'}
          </div>
        </div>
      </div>

      {/* Legal & Medical Certification Footer */}
      <div className="text-center pt-2 text-[10px] text-stone-400 border-t border-stone-100 flex items-center justify-between">
        <span>{pCopy.verifiedCert}</span>
        <span className="font-mono">NutriShift Clinic Portal • {new Date().getFullYear()}</span>
      </div>
    </div>
  );
}

/**
 * Renders an InBody Service Report in A4, A5, or 80mm continuous thermal layout
 * for both interactive modal preview and native browser printing.
 */
export function InBodyPrintableDocument({
  templateTitle,
  fields,
  values,
  assessedAt,
  patientName,
  patientCode,
  patientAge,
  patientGender,
  verifiedBy,
  format = 'a4',
  thermalWidthMm = 80,
  locale = 'ar',
}: InBodyPrintableDocumentProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const categorizedGroups = groupAndSortFieldsByCategory(fields);
  const resolvedPatientName = patientName?.trim() || copy.review.print.unregisteredPatient;
  const resolvedPatientCode = patientCode?.trim() || '-';

  const commonProps: ResolvedDocumentProps = {
    templateTitle,
    categorizedGroups,
    values,
    assessedAt,
    patientName: resolvedPatientName,
    patientCode: resolvedPatientCode,
    patientAge,
    patientGender,
    verifiedBy,
    locale,
    copy,
  };

  if (format === 'thermal') {
    return <ThermalReceiptDocument {...commonProps} thermalWidthMm={thermalWidthMm} />;
  }

  return <StandardSheetDocument {...commonProps} format={format} />;
}
