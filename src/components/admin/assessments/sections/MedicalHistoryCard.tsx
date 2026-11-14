'use client';

import React from 'react';
import { Stethoscope } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface MedicalHistoryCardProps {
  data?: Record<string, unknown>;
}

export function MedicalHistoryCard({ data = {} }: MedicalHistoryCardProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 font-sans" dir="rtl">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-800 mb-4">
        <Stethoscope className="w-5 h-5 text-rose-400" />
        <h4 className="font-bold text-sm text-white">{assessmentsCopyAr.sections.medical}</h4>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-slate-400 block mb-0.5">قائمة الأدوية:</span>
          <span className="font-semibold text-white">{(data.medicationsList as string) || 'لا يوجد'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">الحساسية المعروفة:</span>
          <span className="font-semibold text-white">{(data.allergiesList as string) || 'لا يوجد'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">العمليات السابقة:</span>
          <span className="font-semibold text-white">{(data.hadSurgeries as string) || 'لا يوجد'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">التدخين:</span>
          <span className="font-semibold text-white">{(data.isSmoking as string) || 'غير مدخن'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">جودة النوم:</span>
          <span className="font-semibold text-white">{(data.sleepIssues as string) || 'طبيعي'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">الأكل العاطفي / التوتر:</span>
          <span className="font-semibold text-white">{(data.emotionalEating as string) || 'لا يوجد'}</span>
        </div>
      </div>
    </div>
  );
}
