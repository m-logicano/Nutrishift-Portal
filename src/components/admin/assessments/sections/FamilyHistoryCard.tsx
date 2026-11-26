'use client';

import React from 'react';
import { Users } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { FieldIcon, getDefaultFieldIcons } from '../FieldIcon';

export interface FamilyHistoryCardProps {
  readonly data?: Record<string, unknown>;
  readonly fieldIcons?: Record<string, string>;
  readonly locale?: AdminUiLocale;
}

export function FamilyHistoryCard({
  data = {},
  fieldIcons = getDefaultFieldIcons(),
  locale = 'ar',
}: FamilyHistoryCardProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const f = copy.sections.fields;

  const familyChronic = (data.familyHasChronicDiseases as string) || '';
  const geneticDetails = (data.diseaseNature as string) || '';
  const weightTrend = (data.familyWeightTrend as string) || '';

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between py-3 px-5 border-b border-slate-100 bg-[#F9F8F6]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1C3B2B] shadow-2xs shrink-0">
            <Users className="w-4 h-4 text-[#1C3B2B]" />
          </div>
          <h3 className="font-black text-sm md:text-base text-slate-900">{copy.sections.family}</h3>
        </div>
      </div>

      <div className="p-5 space-y-3">
        <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/70 px-3.5 py-2.5 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-500">
            <FieldIcon name={fieldIcons.familyHasChronicDiseases} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="block text-[11px] md:text-xs font-semibold">{f.familyChronicDiseases}</span>
          </div>
          <span className={`text-xs md:text-sm block ${familyChronic ? 'font-bold text-slate-900' : 'font-medium text-slate-400 italic'}`}>
            {familyChronic || f.none}
          </span>
        </div>

        {Boolean(geneticDetails) && (
          <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/70 px-3.5 py-2.5 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-500">
              <FieldIcon name={fieldIcons.diseaseNature} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="block text-[11px] md:text-xs font-semibold">{f.geneticDiseasesDetail}</span>
            </div>
            <span className="text-xs md:text-sm font-bold text-slate-900 block break-words">{geneticDetails}</span>
          </div>
        )}

        <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/70 px-3.5 py-2.5 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-500">
            <FieldIcon name={fieldIcons.familyWeightTrend} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="block text-[11px] md:text-xs font-semibold">{f.familyWeightTrend}</span>
          </div>
          <span className={`text-xs md:text-sm block ${weightTrend ? 'font-bold text-slate-900' : 'font-medium text-slate-400 italic'}`}>
            {weightTrend || '-'}
          </span>
        </div>
      </div>
    </div>
  );
}
