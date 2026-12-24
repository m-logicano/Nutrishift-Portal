'use client';

import React from 'react';
import type { UseFormRegister } from 'react-hook-form';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';

export interface LifestyleActivityFormValues {
  exercisesRegularly: boolean;
  exerciseFrequencyPerWeek?: string | number;
  dailyActivityLevel?: string;
  workNature?: string;
  sleepQualityIssues?: string;
  severeStressOrDepression?: string;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

/**
 * Form fields for PatientLifestyleActivity (`custom_lifestyle_activity_json`).
 */
export function LifestyleActivityFields({
  register,
  copy,
}: {
  readonly register: UseFormRegister<LifestyleActivityFormValues>;
  readonly copy: PatientProfileCopy['dossier']['nutritionProfile']['lifestyleActivity'];
}): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] px-4 py-3 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register('exercisesRegularly')}
            className="accent-[#1C3B2B] w-4 h-4 shrink-0"
          />
          <span className="text-xs font-bold text-[#1C3B2B]">{copy.exercisesRegularlyLabel}</span>
        </label>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="la-freq" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.exerciseFrequencyLabel}
        </label>
        <input id="la-freq" type="number" step="1" {...register('exerciseFrequencyPerWeek')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="la-daily" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.dailyActivityLabel}
        </label>
        <input id="la-daily" type="text" {...register('dailyActivityLevel')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="la-work" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.workNatureLabel}
        </label>
        <input id="la-work" type="text" {...register('workNature')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="la-sleep" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.sleepIssuesLabel}
        </label>
        <input id="la-sleep" type="text" {...register('sleepQualityIssues')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="la-stress" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.stressIssuesLabel}
        </label>
        <input id="la-stress" type="text" {...register('severeStressOrDepression')} className={INPUT_CLASS} />
      </div>
    </div>
  );
}
