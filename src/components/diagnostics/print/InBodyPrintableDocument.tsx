'use client';

import React from 'react';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import {
  groupAndSortFieldsByCategory,
  type CategorizedFieldsGroup,
} from '@/modules/service-reports/domain/metric-category.registry';

export type PrintPaperFormat = 'a4' | 'a5' | 'thermal';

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
  readonly locale?: AdminUiLocale;
}

export function InBodyPrintableDocument({
  templateTitle,
  fields,
  values,
  assessedAt,
  patientName = 'غير مسجل',
  patientCode = '-',
  patientAge,
  patientGender,
  verifiedBy,
  format = 'a4',
  locale = 'ar',
}: InBodyPrintableDocumentProps): React.ReactElement {
  const copy = getDiagnosticsCopy(locale);
  const pCopy = copy.review.print;
  const bCopy = copy.patientInBody.bilingualMetrics;
  const infoCopy = copy.patientInBody.metricInterpretations;
  const groupsCopy = copy.patientInBody.groups;

  const categorizedGroups: CategorizedFieldsGroup[] = groupAndSortFieldsByCategory(fields);

  // Helper to format numeric values cleanly
  const formatVal = (key: string): string => {
    const raw = values[key];
    if (raw === null || raw === undefined || raw === '') return '-';
    return String(raw);
  };

  if (format === 'thermal') {
    return (
      <div className="inbody-print-thermal bg-white text-black font-mono text-[11px] leading-tight select-all">
        {/* Header */}
        <div className="text-center pb-2 border-b-2 border-dashed border-black">
          <div className="font-extrabold text-[13px] tracking-tight">{pCopy.clinicHeader}</div>
          <div className="text-[9px] uppercase tracking-wider">{pCopy.clinicSub}</div>
          <div className="text-[10px] font-bold mt-1 text-slate-800">{templateTitle}</div>
        </div>

        {/* Patient Details */}
        <div className="py-2 border-b border-dashed border-black space-y-0.5 text-[10px]">
          <div className="flex justify-between">
            <span>المريض:</span>
            <span className="font-bold">{patientName}</span>
          </div>
          <div className="flex justify-between">
            <span>كود المريض:</span>
            <span>{patientCode}</span>
          </div>
          <div className="flex justify-between">
            <span>التاريخ:</span>
            <span>{assessedAt || '-'}</span>
          </div>
          {(patientAge || patientGender) && (
            <div className="flex justify-between">
              <span>البيانات:</span>
              <span>
                {patientAge ? `${patientAge} سنة` : ''}{' '}
                {patientGender ? `• ${patientGender === 'Male' ? 'ذكر' : 'أنثى'}` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Categorized Metrics */}
        {categorizedGroups
          .filter((g) => g.category !== 'notes_metadata')
          .map((group) => {
            let groupTitle: string = group.style.key;
            if (group.category === 'basic_measurements') groupTitle = groupsCopy.measurements;
            else if (group.category === 'muscles_data') groupTitle = groupsCopy.musclesData;
            else if (group.category === 'fats_data') groupTitle = groupsCopy.fatsData;
            else if (group.category === 'metabolism_score') groupTitle = groupsCopy.metabolismAndScore;
            else if (group.category === 'segmental_symmetry') groupTitle = groupsCopy.symmetryAnalysis;

            return (
              <div key={group.category} className="py-1.5 border-b border-dashed border-black">
                <div className="font-bold text-[10px] bg-black text-white px-1 py-0.5 mb-1 inline-block">
                  [{groupTitle}]
                </div>
                <div className="space-y-1 text-[10px]">
                  {group.fields.map((f) => {
                    const label = bCopy[f.key as keyof typeof bCopy]?.primary ?? f.labelAr;
                    const val = formatVal(f.key);
                    return (
                      <div key={f.key} className="flex justify-between items-center">
                        <span className="text-slate-800">{label}:</span>
                        <span className="font-bold font-mono">
                          {val} {f.unit ? f.unit : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

        {/* Footer */}
        <div className="pt-2 text-center text-[9px] space-y-1">
          {verifiedBy && <div>المعتمد: {verifiedBy}</div>}
          <div className="border-t border-dashed border-black pt-1">{pCopy.verifiedCert}</div>
          <div className="text-[8px] text-slate-500">NutriShift Clinical Diagnostics • 80mm</div>
        </div>
      </div>
    );
  }

  // A4 and A5 Layouts
  const isA5 = format === 'a5';

  return (
    <div
      className={`${
        isA5 ? 'inbody-print-a5 text-xs' : 'inbody-print-a4 text-sm'
      } bg-white text-slate-900 mx-auto space-y-4`}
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
            <span className="text-slate-400">تاريخ الفحص:</span>{' '}
            <span className="font-semibold text-slate-900">{assessedAt || '-'}</span>
          </div>
          <div>
            <span className="text-slate-400">كود المريض:</span>{' '}
            <span className="font-mono font-bold text-slate-900">{patientCode}</span>
          </div>
          {verifiedBy && (
            <div>
              <span className="text-slate-400">أخصائي الحالة:</span>{' '}
              <span className="font-medium text-emerald-800">{verifiedBy}</span>
            </div>
          )}
        </div>
      </div>

      {/* Patient Banner */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-stone-500">اسم المريض:</span>{' '}
          <span className="font-bold text-stone-900 text-sm">{patientName}</span>
        </div>
        <div className="flex items-center gap-4 text-stone-700">
          {patientAge && (
            <div>
              <span className="text-stone-500">العمر:</span>{' '}
              <span className="font-semibold">{patientAge} سنة</span>
            </div>
          )}
          {patientGender && (
            <div>
              <span className="text-stone-500">النوع:</span>{' '}
              <span className="font-semibold">{patientGender === 'Male' ? 'ذكر' : 'أنثى'}</span>
            </div>
          )}
          {Boolean(values.heightCm) && (
            <div>
              <span className="text-stone-500">الطول:</span>{' '}
              <span className="font-semibold">{String(values.heightCm)} سم</span>
            </div>
          )}
          {Boolean(values.weightKg) && (
            <div>
              <span className="text-stone-500">الوزن:</span>{' '}
              <span className="font-semibold">{String(values.weightKg)} كجم</span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-2.5 text-center">
          <div className="text-[10px] text-sky-800 font-medium">مؤشر كتلة الجسم (BMI)</div>
          <div className="text-base font-extrabold text-sky-950 font-mono mt-0.5">
            {formatVal('bmi')} <span className="text-[10px] font-normal">kg/m²</span>
          </div>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-2.5 text-center">
          <div className="text-[10px] text-amber-800 font-medium">كتلة الدهون (BFM)</div>
          <div className="text-base font-extrabold text-amber-950 font-mono mt-0.5">
            {formatVal('bfmKg')} <span className="text-[10px] font-normal">kg</span>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5 text-center">
          <div className="text-[10px] text-emerald-800 font-medium">الكتلة العضلية (SMM)</div>
          <div className="text-base font-extrabold text-emerald-950 font-mono mt-0.5">
            {formatVal('smmKg')} <span className="text-[10px] font-normal">kg</span>
          </div>
        </div>

        <div className="rounded-lg border border-purple-200 bg-purple-50/40 p-2.5 text-center">
          <div className="text-[10px] text-purple-800 font-medium">درجة InBody الإجمالية</div>
          <div className="text-base font-extrabold text-purple-950 font-mono mt-0.5">
            {formatVal('inbodyScore')} <span className="text-[10px] font-normal">/100</span>
          </div>
        </div>
      </div>

      {/* Categorized Detailed Tables */}
      <div className="space-y-3">
        {categorizedGroups
          .filter((g) => g.category !== 'notes_metadata')
          .map((group) => {
            let groupTitle: string = group.style.key;
            if (group.category === 'basic_measurements') groupTitle = groupsCopy.measurements;
            else if (group.category === 'muscles_data') groupTitle = groupsCopy.musclesData;
            else if (group.category === 'fats_data') groupTitle = groupsCopy.fatsData;
            else if (group.category === 'metabolism_score') groupTitle = groupsCopy.metabolismAndScore;
            else if (group.category === 'segmental_symmetry') groupTitle = groupsCopy.symmetryAnalysis;

            return (
              <div key={group.category} className="rounded-xl border border-stone-200 overflow-hidden">
                <div className={`px-3 py-1.5 font-bold text-xs ${group.style.cardBg} ${group.style.titleText} border-b border-stone-200 flex items-center justify-between`}>
                  <span>{groupTitle}</span>
                  <span className="text-[10px] font-normal text-stone-500">
                    {group.fields.length} مؤشرات
                  </span>
                </div>
                <table className="w-full text-right text-xs">
                  <thead className="bg-stone-50 border-b border-stone-200 text-[11px] text-stone-600">
                    <tr>
                      <th className="py-1 px-3">المؤشر الإكلينيكي</th>
                      <th className="py-1 px-3 text-center">القيمة المقاسة</th>
                      <th className="py-1 px-3 text-center">الوحدة</th>
                      <th className="py-1 px-3">المعدل المرجعي الطبيعي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {group.fields.map((f) => {
                      const bMetric = bCopy[f.key as keyof typeof bCopy];
                      const label = bMetric?.primary ?? f.labelAr;
                      const subLabel = bMetric?.secondary ?? f.labelEn;
                      const refInfo = infoCopy[f.key as keyof typeof infoCopy]?.normalRange ?? '-';
                      const val = formatVal(f.key);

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
            {values.notes ? String(values.notes) : 'الخطة العلاجية والبرنامج الغذائي مستمران وفقاً للقياسات أعلاه.'}
          </p>
        </div>

        <div className="flex flex-col justify-between items-end border border-stone-200 rounded-xl p-3 text-xs">
          <div className="text-stone-500 font-medium">{pCopy.signatureLabel}</div>
          <div className="pt-6 border-b border-stone-400 w-36 text-center font-mono text-[10px] text-stone-400">
            {verifiedBy || 'د. أخصائي التغذية'}
          </div>
        </div>
      </div>

      {/* Legal & Medical Certification Footer */}
      <div className="text-center pt-2 text-[10px] text-stone-400 border-t border-stone-100 flex items-center justify-between">
        <span>{pCopy.verifiedCert}</span>
        <span className="font-mono">NutriShift Clinic Portal System • {new Date().getFullYear()}</span>
      </div>
    </div>
  );
}
