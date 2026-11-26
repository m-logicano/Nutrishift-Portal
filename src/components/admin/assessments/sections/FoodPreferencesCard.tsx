'use client';

import React from 'react';
import { Utensils } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { FieldIcon, getDefaultFieldIcons } from '../FieldIcon';

export interface FoodPreferencesCardProps {
  readonly data?: Record<string, unknown>;
  readonly fieldIcons?: Record<string, string>;
  readonly locale?: AdminUiLocale;
}

export function FoodPreferencesCard({
  data = {},
  fieldIcons = getDefaultFieldIcons(),
  locale = 'ar',
}: FoodPreferencesCardProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const f = copy.sections.fields;

  const vegetables = (data.favoriteVegetables as string) || '';
  const proteins = (data.favoriteProteins as string) || '';
  const disliked = (data.dislikedFoods as string) || '';
  const sweets = (data.sweetsCravings as string) || '';

  const fields = [
    { id: 'favoriteVegetables', label: f.favoriteVegetables, value: vegetables, icon: fieldIcons.favoriteVegetables },
    { id: 'favoriteProteins', label: f.favoriteProteins, value: proteins, icon: fieldIcons.favoriteProteins },
    { id: 'dislikedFoods', label: f.dislikedFoods, value: disliked, icon: fieldIcons.dislikedFoods },
    { id: 'sweetsCravings', label: f.sweetsCravings, value: sweets, icon: fieldIcons.sweetsCravings },
  ];

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between py-3 px-5 border-b border-slate-100 bg-[#F9F8F6]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1C3B2B] shadow-2xs shrink-0">
            <Utensils className="w-4 h-4 text-[#1C3B2B]" />
          </div>
          <h3 className="font-black text-sm md:text-base text-slate-900">{copy.sections.preferences}</h3>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {fields.map((item) => (
            <div key={item.id} className="rounded-xl bg-[#F9F8F6] border border-slate-200/70 px-3.5 py-2.5 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500">
                <FieldIcon name={item.icon} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="block text-[11px] md:text-xs font-semibold">{item.label}</span>
              </div>
              <span
                className={`text-xs md:text-sm block break-words ${
                  item.value ? 'font-bold text-slate-900' : 'font-medium text-slate-400 italic'
                }`}
              >
                {item.value || '-'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
