'use client';

import React from 'react';
import { User } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface PersonalHistoryCardProps {
  data?: Record<string, unknown>;
}

export function PersonalHistoryCard({ data = {} }: PersonalHistoryCardProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 font-sans" dir="rtl">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-800 mb-4">
        <User className="w-5 h-5 text-blue-400" />
        <h4 className="font-bold text-sm text-white">{assessmentsCopyAr.sections.personal}</h4>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-slate-400 block mb-0.5">الاسم:</span>
          <span className="font-semibold text-white">{(data.fullName as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">الهاتف:</span>
          <span className="font-semibold text-white">{(data.phone as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">السن:</span>
          <span className="font-semibold text-white">{data.age ? `${data.age} سنة` : '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">المهنة:</span>
          <span className="font-semibold text-white">{(data.job as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">طبيعة العمل:</span>
          <span className="font-semibold text-white">{(data.workNature as string) || '-'}</span>
        </div>
      </div>
    </div>
  );
}
