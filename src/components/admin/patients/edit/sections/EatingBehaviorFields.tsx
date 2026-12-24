'use client';

import React from 'react';
import type { UseFormRegister } from 'react-hook-form';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';

export interface EatingBehaviorFormValues {
  earlyHunger: 'yes' | 'no' | 'unknown';
  earlyHungerNotes?: string;
  emotionalEating?: string;
  appetiteType?: string;
  mealsPerDay?: string | number;
  waterLitersPerDay?: string | number;
  caffeineCupsPerDay?: string | number;
  fastFoodFrequency?: string;
  sodaFrequency?: string;
  sweetsOrSavory?: '' | 'sweets' | 'savory' | 'both' | 'none';
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

/**
 * Form fields for PatientEatingBehavior (`custom_eating_behavior_json`).
 */
export function EatingBehaviorFields({
  register,
  copy,
  selectPlaceholder,
}: {
  readonly register: UseFormRegister<EatingBehaviorFormValues>;
  readonly copy: PatientProfileCopy['dossier']['nutritionProfile']['eatingBehavior'];
  readonly selectPlaceholder: string;
}): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label htmlFor="eb-early-hunger" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.earlyHungerLabel}
        </label>
        <select id="eb-early-hunger" {...register('earlyHunger')} className={INPUT_CLASS}>
          <option value="unknown">{copy.earlyHungerUnknown}</option>
          <option value="yes">{copy.earlyHungerYes}</option>
          <option value="no">{copy.earlyHungerNo}</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-sweets-savory" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.sweetsOrSavoryLabel}
        </label>
        <select id="eb-sweets-savory" {...register('sweetsOrSavory')} className={INPUT_CLASS}>
          <option value="">{selectPlaceholder}</option>
          <option value="sweets">{copy.sweets}</option>
          <option value="savory">{copy.savory}</option>
          <option value="both">{copy.both}</option>
          <option value="none">{copy.none}</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-meals" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.mealsPerDayLabel}
        </label>
        <input id="eb-meals" type="number" step="1" {...register('mealsPerDay')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-water" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.waterLitersLabel}
        </label>
        <input id="eb-water" type="number" step="0.1" {...register('waterLitersPerDay')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-caffeine" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.caffeineCupsLabel}
        </label>
        <input id="eb-caffeine" type="number" step="1" {...register('caffeineCupsPerDay')} className={`${INPUT_CLASS} font-mono`} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-appetite" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.appetiteTypeLabel}
        </label>
        <input id="eb-appetite" type="text" {...register('appetiteType')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-fastfood" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.fastFoodFrequencyLabel}
        </label>
        <input id="eb-fastfood" type="text" {...register('fastFoodFrequency')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="eb-soda" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.sodaFrequencyLabel}
        </label>
        <input id="eb-soda" type="text" {...register('sodaFrequency')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="eb-emotional" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.emotionalEatingLabel}
        </label>
        <input id="eb-emotional" type="text" {...register('emotionalEating')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="eb-early-notes" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.earlyHungerNotesLabel}
        </label>
        <input id="eb-early-notes" type="text" {...register('earlyHungerNotes')} className={INPUT_CLASS} />
      </div>
    </div>
  );
}
