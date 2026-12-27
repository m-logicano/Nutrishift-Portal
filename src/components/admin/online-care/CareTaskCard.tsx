'use client';

import React from 'react';
import {
  Calendar,
  MessageCircle,
  CheckCircle2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { CARE_CONFIG } from '@/config/care';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import type { CareModality } from '@/modules/care/domain/care-session.types';
import type { CareTaskItem } from '@/modules/online-care/contracts/online-care.contract';

interface Props {
  task: CareTaskItem;
  onComplete?: (taskId: string) => void;
  onUploadPlan?: (taskId: string) => void;
  showTier?: boolean;
  modality?: CareModality;
}

const TIER_BADGES: Record<string, string> = {
  basic: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  comprehensive: 'bg-blue-100 text-blue-800 border-blue-200',
  intensive: 'bg-purple-100 text-purple-800 border-purple-200',
  vip: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
};

const TASK_TYPE_LABELS: Record<CareTaskItem['taskType'], { ar: string; en: string }> = {
  new_assessment_audit: { ar: 'تدقيق استبيان جديد', en: 'Assessment Audit' },
  meal_plan_due: { ar: 'تسليم الخطة الغذائية', en: 'Meal Plan Due' },
  weekly_checkin: { ar: 'متابعة أسبوعية', en: 'Weekly Check-in' },
  whatsapp_escalation: { ar: 'استفسار واتساب عاجل', en: 'WhatsApp Escalation' },
};

const PRIORITY_BADGES: Record<CareTaskItem['priority'], { label: { ar: string; en: string }; color: string }> = {
  urgent: { label: { ar: 'عاجل جداً', en: 'Urgent' }, color: 'bg-red-50 text-red-700 border-red-200 font-bold' },
  high: { label: { ar: 'أولوية عالية', en: 'High' }, color: 'bg-amber-50 text-amber-700 border-amber-200 font-semibold' },
  medium: { label: { ar: 'متوسطة', en: 'Medium' }, color: 'bg-blue-50 text-blue-700 border-blue-200' },
  low: { label: { ar: 'عادية', en: 'Low' }, color: 'bg-slate-50 text-slate-600 border-slate-200' },
};

export function CareTaskCard({
  task,
  onComplete,
  onUploadPlan,
  showTier,
  modality = CARE_CONFIG.modalities.online,
}: Props) {
  const { locale } = useSafeLocale();
  const careCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const isClinic = modality === CARE_CONFIG.modalities.clinic;
  const shouldShowTier = showTier !== undefined ? showTier : !isClinic;

  const copy = {
    plans: isClinic ? careCopy.clinic.plans : careCopy.online.plans,
    tiers: careCopy.tiers,
  };
  const isEn = locale === 'en';

  const waUrl = buildWhatsAppUrl(task.patientPhone);

  const typeConfig = TASK_TYPE_LABELS[task.taskType];
  const priorityConfig = PRIORITY_BADGES[task.priority];
  const tierLabel = copy.tiers[task.tier as keyof typeof copy.tiers] || task.tier;

  return (
    <Card className={cn(
      'rounded-xl border transition-all hover:shadow-sm bg-white',
      task.priority === 'urgent' ? 'border-red-300 ring-1 ring-red-500/20' : 'border-slate-200'
    )}>
      <CardContent className="p-4 space-y-3">
        {/* Header: Task Type, Tier, Priority */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800">
              {typeConfig[isEn ? 'en' : 'ar']}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {shouldShowTier && (
              <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full border', TIER_BADGES[task.tier])}>
                {tierLabel}
              </span>
            )}
            <span className={cn('text-[10px] px-2 py-0.5 rounded-full border', priorityConfig.color)}>
              {priorityConfig.label[isEn ? 'en' : 'ar']}
            </span>
          </div>
        </div>

        {/* Patient Info */}
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div>
              <PatientProfileLink
                patientId={task.patientId}
                patientName={task.patientName}
                patientPhone={task.patientPhone}
                className="font-bold text-sm text-slate-900 truncate"
              />
            </div>
            <div className="text-xs text-slate-500 font-mono mt-0.5">
              {task.patientPhone}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>{copy.plans.dueDate}: {task.dueDate}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <a
            href={waUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 p-1.5 rounded hover:bg-emerald-50 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{copy.plans.sendWhatsappBtn}</span>
          </a>

          <div className="flex items-center gap-2">
            {task.taskType === 'meal_plan_due' && onUploadPlan && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onUploadPlan(task.taskId)}
                className="h-7 px-2.5 text-xs text-slate-700 border-slate-200 hover:bg-slate-50 gap-1.5"
              >
                <Upload className="w-3 h-3 text-slate-500" />
                <span>{copy.plans.uploadPlanBtn}</span>
              </Button>
            )}

            {task.status !== 'completed' && onComplete && (
              <Button
                type="button"
                size="sm"
                onClick={() => onComplete(task.taskId)}
                className="h-7 px-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{copy.plans.markDeliveredBtn}</span>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
