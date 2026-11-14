'use client';

import React from 'react';
import { Users } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface FamilyHistoryCardProps {
  data?: Record<string, unknown>;
}

export function FamilyHistoryCard({ data = {} }: FamilyHistoryCardProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 font-sans" dir="rtl">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-800 mb-4">
        <Users className="w-5 h-5 text-purple-400" />
        <h4 className="font-bold text-sm text-white">{assessmentsCopyAr.sections.family}</h4>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <span className="text-slate-400 block mb-0.5">أمراض مزمنة بالعائلة:</span>
          <span className="font-semibold text-white">{(data.familyHasChronicDiseases as string) || 'لا يوجد'}</span>
        </div>
        {Boolean(data.diseaseNature) && (
          <div>
            <span className="text-slate-400 block mb-0.5">تفاصيل الأمراض الوراثية:</span>
            <span className="font-semibold text-white">{String(data.diseaseNature)}</span>
          </div>
        )}
        <div>
          <span className="text-slate-400 block mb-0.5">نمط الوزن العائلي:</span>
          <span className="font-semibold text-white">{(data.familyWeightTrend as string) || '-'}</span>
        </div>
      </div>
    </div>
  );
}
