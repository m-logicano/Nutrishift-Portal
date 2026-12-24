'use client';

import React from 'react';
import type { UseFormRegister } from 'react-hook-form';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';

export interface WeightHistoryFormValues {
  childhoodWeightTrend?: string;
  lastYearWeightKg?: string | number;
  highestWeightKg?: string | number;
  lowestWeightKg?: string | number;
  weightGainOnset?: string;
  previousDietAttemptsCount?: string | number;
  previousDietDuration?: string;
  previousDietWeightLostKg?: string | number;
  previousDietMethod?: string;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

/**
 * Form fields for PatientWeightHistory (`custom_weight_history_json`).
 */
export function WeightHistoryFields({
  register,
  copy,
}: {
  readonly register: UseFormRegister<WeightHistoryFormValues>;
  readonly copy: PatientProfileCopy['dossier']['nutritionProfile']['weightHistory'];
}): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label htmlFor="wh-childhood" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.childhoodTrendLabel}
        </label>
        <input id="wh-childhood" type="text" {...register('childhoodWeightTrend')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-onset" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.weightGainOnsetLabel}
        </label>
        <input id="wh-onset" type="text" {...register('weightGainOnset')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-last-year" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.lastYearWeightLabel}
        </label>
        <input id="wh-last-year" type="number" step="0.1" {...register('lastYearWeightKg')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-highest" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.highestWeightLabel}
        </label>
        <input id="wh-highest" type="number" step="0.1" {...register('highestWeightKg')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-lowest" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.lowestWeightLabel}
        </label>
        <input id="wh-lowest" type="number" step="0.1" {...register('lowestWeightKg')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-attempts" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.previousAttemptsLabel}
        </label>
        <input id="wh-attempts" type="number" step="1" {...register('previousDietAttemptsCount')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-lost" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.weightLostLabel}
        </label>
        <input id="wh-lost" type="number" step="0.1" {...register('previousDietWeightLostKg')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wh-duration" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.previousDietDurationLabel}
        </label>
        <input id="wh-duration" type="text" {...register('previousDietDuration')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="wh-method" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.dietMethodLabel}
        </label>
        <input id="wh-method" type="text" {...register('previousDietMethod')} className={INPUT_CLASS} />
      </div>
    </div>
  );
}
