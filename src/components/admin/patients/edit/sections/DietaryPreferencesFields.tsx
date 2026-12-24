'use client';

import React from 'react';
import type { UseFormRegister } from 'react-hook-form';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';

export interface DietaryPreferencesFormValues {
  favoriteVegetables?: string;
  favoriteProteins?: string;
  favoriteDairy?: string;
  favoriteDrinks?: string;
  dislikedFoods?: string;
  sweetsCravings?: string;
  breadlessMealsFeasible?: string;
  breadlessMealRoutine?: string;
}

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-xl border border-slate-200/90 bg-[#F9F8F6] text-sm text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10 focus:outline-none transition-all';

/**
 * Form fields for PatientDietaryPreferences (`custom_dietary_preferences_json`).
 */
export function DietaryPreferencesFields({
  register,
  copy,
  breadlessPlaceholder,
  breadlessHint,
}: {
  readonly register: UseFormRegister<DietaryPreferencesFormValues>;
  readonly copy: PatientProfileCopy['dossier']['nutritionProfile']['dietaryPreferences'];
  readonly breadlessPlaceholder: string;
  readonly breadlessHint: string;
}): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label htmlFor="dp-veg" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.favoriteVegetablesLabel}
        </label>
        <input id="dp-veg" type="text" {...register('favoriteVegetables')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="dp-protein" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.favoriteProteinsLabel}
        </label>
        <input id="dp-protein" type="text" {...register('favoriteProteins')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="dp-dairy" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.favoriteDairyLabel}
        </label>
        <input id="dp-dairy" type="text" {...register('favoriteDairy')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="dp-drinks" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.favoriteDrinksLabel}
        </label>
        <input id="dp-drinks" type="text" {...register('favoriteDrinks')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="dp-disliked" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.dislikedFoodsLabel}
        </label>
        <input id="dp-disliked" type="text" {...register('dislikedFoods')} className={INPUT_CLASS} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="dp-cravings" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.sweetsCravingsLabel}
        </label>
        <input id="dp-cravings" type="text" {...register('sweetsCravings')} className={INPUT_CLASS} />
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="dp-breadless-feasible" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.breadlessFeasibleLabel}
        </label>
        <input
          id="dp-breadless-feasible"
          type="text"
          placeholder={breadlessPlaceholder}
          {...register('breadlessMealsFeasible')}
          className={INPUT_CLASS}
        />
        <p className="text-[11px] text-[#56685E]">{breadlessHint}</p>
      </div>

      <div className="sm:col-span-2 space-y-1.5">
        <label htmlFor="dp-breadless-routine" className="block text-xs font-bold text-[#1C3B2B]">
          {copy.breadlessRoutineLabel}
        </label>
        <input id="dp-breadless-routine" type="text" {...register('breadlessMealRoutine')} className={INPUT_CLASS} />
      </div>
    </div>
  );
}
