'use client';

import React from 'react';
import { Activity } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface ObesityActivityCardProps {
  data?: Record<string, unknown>;
}

export function ObesityActivityCard({ data = {} }: ObesityActivityCardProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-slate-100 font-sans" dir="rtl">
      <div className="flex items-center gap-2 pb-3 border-b border-slate-800 mb-4">
        <Activity className="w-5 h-5 text-cyan-400" />
        <h4 className="font-bold text-sm text-white">{assessmentsCopyAr.sections.obesityActivity}</h4>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-slate-400 block mb-0.5">الوزن الحالي:</span>
          <span className="font-semibold text-white">{data.currentWeightKg ? `${data.currentWeightKg} كجم` : '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">الطول:</span>
          <span className="font-semibold text-white">{data.currentHeightCm ? `${data.currentHeightCm} سم` : '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">الوزن المستهدف:</span>
          <span className="font-semibold text-white">{data.targetWeightKg ? `${data.targetWeightKg} كجم` : '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">مستوى النشاط:</span>
          <span className="font-semibold text-white">{(data.dailyActivityLevel as string) || '-'}</span>
        </div>
        <div>
          <span className="text-slate-400 block mb-0.5">بداية زيادة الوزن:</span>
          <span className="font-semibold text-white">{(data.weightGainOnset as string) || '-'}</span>
        </div>
      </div>
    </div>
  );
}
