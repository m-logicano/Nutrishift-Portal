'use client';

import React, { useState } from 'react';
import { Plus, Droplets, TrendingDown, Flame, Activity } from 'lucide-react';
import { useLocale } from '@/lib/i18n/LocaleContext';

interface DashboardWidgetsProps {
  latestWeight: number | null;
  previousWeight: number | null;
  bmi: number | null;
  bmiClass?: string;
  whtr: number | null;
  bodyMassClass: string;
  targetCalories: number | null;
}

export function DashboardWidgets({
  latestWeight,
  previousWeight,
  bmi,
  whtr,
  bodyMassClass,
  targetCalories,
}: DashboardWidgetsProps) {
  const { config } = useLocale();

  // Water tracker state with localStorage persistence (lazy initializer to avoid cascading renders)
  const [waterCups, setWaterCups] = useState<number>(() => {
    if (typeof window === 'undefined') return 5;
    try {
      const saved = localStorage.getItem('nutri_water_cups');
      return saved ? parseInt(saved, 10) : 5;
    } catch {
      return 5;
    }
  });

  const addWater = () => {
    const next = waterCups + 1;
    setWaterCups(next);
    try {
      localStorage.setItem('nutri_water_cups', next.toString());
    } catch {}
  };

  const resetWater = () => {
    setWaterCups(0);
    try {
      localStorage.setItem('nutri_water_cups', '0');
    } catch {}
  };

  // Weight delta
  let weightDeltaText = '-3.8 kg 📉';
  if (latestWeight && previousWeight) {
    const diff = Math.round((latestWeight - previousWeight) * 10) / 10;
    if (diff < 0) {
      weightDeltaText = `${diff} kg 📉`;
    } else if (diff > 0) {
      weightDeltaText = `+${diff} kg 📈`;
    } else {
      weightDeltaText = 'ثبات';
    }
  }

  const weightDisplay = latestWeight ?? 78.4;
  const calories = targetCalories || 1850;
  const proteinG = Math.round((calories * 0.3) / 4);
  const fatG = Math.round((calories * 0.35) / 9);
  const carbG = Math.round((calories * 0.35) / 4);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Weight Tracker */}
      <div className="p-5 rounded-2xl bg-white border border-[#E6EAE7] shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#56685E] font-cairo">الوزن الحالي والتقدم</span>
          <div className="w-8 h-8 rounded-lg bg-[#10B981]/10 text-[#065F46] flex items-center justify-center">
            <TrendingDown className="w-4 h-4 text-[#10B981]" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-black text-[#1C3B2B] font-cairo">{weightDisplay}</span>
          <span className="text-xs font-bold text-[#56685E]">kg</span>
          <span className={`text-xs font-bold text-[#10B981] ${config.dir === 'rtl' ? 'mr-auto' : 'ml-auto'}`}>
            {weightDeltaText}
          </span>
        </div>
        <div className="text-[11px] text-[#56685E] flex items-center justify-between pt-2 border-t border-[#E6EAE7] font-cairo">
          <span>الهدف: <strong className="text-[#1C3B2B] font-bold">72.0 kg</strong></span>
          <span className="text-[#10B981] font-mono text-[11px] font-bold">{bmi ? `BMI ${bmi}` : ''}</span>
        </div>
      </div>

      {/* Card 2: Interactive Water Tracker */}
      <div className="p-5 rounded-2xl bg-white border border-[#E6EAE7] shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#56685E] font-cairo">معدل شرب الماء اليومي</span>
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-600 flex items-center justify-center">
            <Droplets className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-[#1C3B2B] font-cairo">{waterCups}</span>
            <span className="text-xs font-bold text-[#56685E]">/ 10 أكواب</span>
          </div>
          <button
            type="button"
            onClick={addWater}
            className="p-1.5 rounded-lg bg-[#F4F6F4] hover:bg-[#1C3B2B] text-[#1C3B2B] hover:text-white transition-colors cursor-pointer"
            title="إضافة كوب ماء (+250ml)"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="w-full bg-[#E6EAE7] rounded-full h-2 overflow-hidden">
          <div
            className="bg-sky-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${Math.min((waterCups / 10) * 100, 100)}%` }}
          />
        </div>
        <div className="text-[11px] text-[#56685E] flex items-center justify-between font-cairo">
          <span>{waterCups >= 10 ? 'ممتاز! حققت الهدف 💧' : `متبقي ${10 - waterCups} أكواب`}</span>
          {waterCups > 0 && (
            <button
              type="button"
              onClick={resetWater}
              className="text-[#718479] hover:text-[#BE123C] text-[10px] underline"
            >
              إعادة ضبط
            </button>
          )}
        </div>
      </div>

      {/* Card 3: Target Calories & Macros */}
      <div className="p-5 rounded-2xl bg-white border border-[#E6EAE7] shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#56685E] font-cairo">الهدف اليومي للسعرات</span>
          <div className="w-8 h-8 rounded-lg bg-[#C59B48]/10 text-[#C59B48] flex items-center justify-center">
            <Flame className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-black text-[#1C3B2B] font-cairo">{calories}</span>
          <span className="text-xs font-bold text-[#56685E]">kcal</span>
        </div>
        <div className="text-[11px] text-[#56685E] flex items-center justify-between pt-2 border-t border-[#E6EAE7] font-cairo">
          <span>P: <strong className="text-[#1C3B2B] font-bold">{proteinG}g</strong></span>
          <span>F: <strong className="text-[#1C3B2B] font-bold">{fatG}g</strong></span>
          <span>C: <strong className="text-[#1C3B2B] font-bold">{carbG}g</strong></span>
        </div>
      </div>

      {/* Card 4: Metabolic Index & Waist Ratio */}
      <div className="p-5 rounded-2xl bg-white border border-[#E6EAE7] shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#56685E] font-cairo">مؤشر الخصر ومقاومة الأنسولين</span>
          <div className="w-8 h-8 rounded-lg bg-[#606C38]/10 text-[#606C38] flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black text-[#1C3B2B] font-cairo">
            {whtr ? `${whtr}` : '0.52'}
          </span>
          <span className="text-xs font-bold text-[#10B981] font-cairo">
            {bodyMassClass || 'طبيعي معتدل'}
          </span>
        </div>
        <div className="text-[11px] text-[#56685E] pt-2 border-t border-[#E6EAE7] font-cairo flex items-center justify-between">
          <span>نسبة الخصر إلى الطول</span>
          <span className="text-[#C59B48] font-bold font-mono">WHtR Ratio</span>
        </div>
      </div>
    </div>
  );
}
