'use client';

import React from 'react';
import { Coffee } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { FieldIcon, getDefaultFieldIcons } from '../FieldIcon';

export interface DietaryHabitsCardProps {
  readonly data?: Record<string, unknown>;
  readonly fieldIcons?: Record<string, string>;
  readonly locale?: AdminUiLocale;
}

export function DietaryHabitsCard({
  data = {},
  fieldIcons = getDefaultFieldIcons(),
  locale = 'ar',
}: DietaryHabitsCardProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const f = copy.sections.fields;

  const meals = data.mealsPerDay ? `${data.mealsPerDay} ${f.mealsCount}` : '';
  const water = data.waterLitersPerDay ? `${data.waterLitersPerDay} ${f.liters}` : '';
  const fastFood = (data.fastFoodFrequency as string) || '';

  const fields = [
    { id: 'mealsPerDay', label: f.mealsPerDay, value: meals, mono: true, icon: fieldIcons.mealsPerDay },
    { id: 'waterLitersPerDay', label: f.waterLitersPerDay, value: water, mono: true, icon: fieldIcons.waterLitersPerDay },
    { id: 'fastFoodFrequency', label: f.fastFoodFrequency, value: fastFood, mono: false, icon: fieldIcons.fastFoodFrequency },
  ];

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between py-3 px-5 border-b border-slate-100 bg-[#F9F8F6]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1C3B2B] shadow-2xs shrink-0">
            <Coffee className="w-4 h-4 text-[#1C3B2B]" />
          </div>
          <h3 className="font-black text-sm md:text-base text-slate-900">{copy.sections.habits}</h3>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {fields.map((item) => (
            <div key={item.id} className="rounded-xl bg-[#F9F8F6] border border-slate-200/70 px-3.5 py-2.5 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500">
                <FieldIcon name={item.icon} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="block text-[11px] md:text-xs font-semibold">{item.label}</span>
              </div>
              <span
                className={`text-xs md:text-sm block truncate ${
                  item.value ? `font-bold text-slate-900 ${item.mono ? 'font-mono' : ''}` : 'font-medium text-slate-400 italic'
                }`}
                title={item.value || undefined}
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
