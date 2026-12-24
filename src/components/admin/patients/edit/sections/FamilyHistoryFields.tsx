'use client';

import React from 'react';
import type { UseFormRegister } from 'react-hook-form';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';

export interface FamilyHistoryFormValues {
  familyHasChronicDiseases: boolean;
  familyDiseaseNature?: string;
  familyWeightTrend?: string;
  familyAverageWeightKg?: string | number;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

/**
 * Form fields for PatientFamilyClinicalHistory (`custom_family_clinical_history_json`).
 */
export function FamilyHistoryFields({
  register,
  copy,
}: {
  readonly register: UseFormRegister<FamilyHistoryFormValues>;
  readonly copy: PatientProfileCopy['dossier']['nutritionProfile']['familyHistory'];
}): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] px-4 py-3 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register('familyHasChronicDiseases')}
            className="accent-[#1C3B2B] w-4 h-4 shrink-0"
          />
          <span className="text-xs font-bold text-[#1C3B2B]">{copy.hasChronicDiseasesLabel}</span>
        </label>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="fh-trend" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.familyWeightTrendLabel}
        </label>
        <input id="fh-trend" type="text" {...register('familyWeightTrend')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="fh-avg-weight" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.familyAverageWeightLabel}
        </label>
        <input id="fh-avg-weight" type="number" step="0.1" {...register('familyAverageWeightKg')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="fh-nature" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.diseaseNatureLabel}
        </label>
        <input id="fh-nature" type="text" {...register('familyDiseaseNature')} className={INPUT_CLASS} />
      </div>
    </div>
  );
}
