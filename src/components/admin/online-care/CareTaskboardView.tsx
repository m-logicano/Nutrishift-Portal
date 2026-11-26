'use client';

import React, { useState } from 'react';
import {
  ClipboardList,
  Clock,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { CARE_CONFIG } from '@/config/care';
import type { CareModality } from '@/modules/care/domain/care-session.types';
import { CareTaskCard } from './CareTaskCard';
import type { CareTaskItem, CareTaskboardResponse } from '@/modules/online-care/contracts/online-care.contract';

interface Props {
  initialTaskboard: CareTaskboardResponse;
  modality?: CareModality;
}

export function CareTaskboardView({
  initialTaskboard,
  modality = CARE_CONFIG.modalities.online,
}: Props) {
  const { locale } = useSafeLocale();
  const careCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const isClinic = modality === CARE_CONFIG.modalities.clinic;
  const modalityCopy = isClinic ? careCopy.clinic : careCopy.online;
  const planActionsCopy = careCopy.online.plans;

  const [mealPlans, setMealPlans] = useState<CareTaskItem[]>(initialTaskboard.mealPlansDue);
  const [assessments, setAssessments] = useState<CareTaskItem[]>(initialTaskboard.pendingAssessments);
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const handleCompleteTask = (taskId: string) => {
    setMealPlans((prev) => prev.filter((t) => t.taskId !== taskId));
    setAssessments((prev) => prev.filter((t) => t.taskId !== taskId));
  };

  const handleUploadPlan = (taskId: string) => {
    setUploadNotice(`${planActionsCopy.uploadNoticePrefix} ${taskId}`);
  };

  const filteredPlans = mealPlans.filter((p) => tierFilter === 'all' || p.tier === tierFilter);
  const filteredAssessments = assessments.filter((a) => tierFilter === 'all' || a.tier === tierFilter);

  return (
    <div className="space-y-4">
      {uploadNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-sky-200 bg-sky-50 text-sky-900 text-xs font-semibold"
        >
          <span>{uploadNotice}</span>
          <button
            type="button"
            onClick={() => setUploadNotice(null)}
            className="text-sky-700 hover:text-sky-950 font-bold px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tier Filter (Online Programs Only) */}
      {!isClinic && (
        <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
          <span className="text-xs font-bold text-slate-700 ml-2">
            {planActionsCopy.tierFilterLabel}
          </span>
          <button
            type="button"
            onClick={() => setTierFilter('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              tierFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {planActionsCopy.allTiers}
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('basic')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              tierFilter === 'basic'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {careCopy.tiers.basic}
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('comprehensive')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              tierFilter === 'comprehensive'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {careCopy.tiers.comprehensive}
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('intensive')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              tierFilter === 'intensive'
                ? 'bg-purple-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {careCopy.tiers.intensive}
          </button>
          <button
            type="button"
            onClick={() => setTierFilter('vip')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              tierFilter === 'vip'
                ? 'bg-amber-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {careCopy.tiers.vip}
          </button>
        </div>
      )}

      {/* Section 1: Meal Plans Due */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-sky-600" />
            <h3 className="font-bold text-base text-slate-900">{modalityCopy.plans.title}</h3>
            <Badge variant="outline" className="text-xs bg-sky-50 text-sky-700 border-sky-200">
              {filteredPlans.length} {planActionsCopy.pendingCountSuffix}
            </Badge>
          </div>
        </div>

        {filteredPlans.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-slate-200 bg-white space-y-1">
            <p className="text-xs text-slate-500 font-medium">{modalityCopy.plans.empty}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlans.map((task) => (
              <CareTaskCard
                key={task.taskId}
                task={task}
                modality={modality}
                onComplete={handleCompleteTask}
                onUploadPlan={handleUploadPlan}
              />
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Pending Intake Audits (Online Care Only) */}
      {!isClinic && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <h3 className="font-bold text-base text-slate-900">
                {planActionsCopy.pendingAuditsTitle}
              </h3>
              <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200">
                {filteredAssessments.length} {planActionsCopy.pendingAuditsCountSuffix}
              </Badge>
            </div>
          </div>

          {filteredAssessments.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-slate-200 bg-white space-y-1">
              <p className="text-xs text-slate-500 font-medium">{modalityCopy.assessments.empty}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAssessments.map((task) => (
                <CareTaskCard
                  key={task.taskId}
                  task={task}
                  modality={modality}
                  onComplete={handleCompleteTask}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
