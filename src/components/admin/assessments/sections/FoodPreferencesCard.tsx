'use client';

import React from 'react';
import { Utensils } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface FoodPreferencesCardProps {
  data?: Record<string, unknown>;
}

export function FoodPreferencesCard({ data = {} }: FoodPreferencesCardProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 font-sans" dir="rtl">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-800 mb-4">
        <Utensils className="w-5 h-5 text-emerald-400" />
        <h4 className="font-bold text-sm text-white">{assessmentsCopyAr.sections.preferences}</h4>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-slate-400 block mb-0.5">الخضروات المفضلة:</span>
          <span className="font-semibold text-white">{(data.favoriteVegetables as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">البروتينات المفضلة:</span>
          <span className="font-semibold text-white">{(data.favoriteProteins as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">أطعمة غير محببة:</span>
          <span className="font-semibold text-white">{(data.dislikedFoods as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">الرغبة في السكريات:</span>
          <span className="font-semibold text-white">{(data.sweetsCravings as string) || '-'}</span>
        </div>
      </div>
    </div>
  );
}
