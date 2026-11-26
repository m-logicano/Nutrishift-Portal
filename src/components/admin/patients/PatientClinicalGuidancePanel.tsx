'use client';

import React from 'react';
import { Sparkles, AlertCircle, ShieldAlert, Tag, CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { ProposedClinicalAction } from '@/modules/clinical-actions/domain/clinical-action.types';

export interface PatientClinicalGuidancePanelProps {
  readonly actions: ProposedClinicalAction[];
  readonly locale?: AdminUiLocale;
}

export function PatientClinicalGuidancePanel({
  actions,
  locale = 'ar',
}: PatientClinicalGuidancePanelProps) {
  const copy = getPatientProfileCopy(locale).dossier.guidancePanel;
  const isAr = locale === 'ar';

  if (!actions || actions.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-emerald-200/60 bg-emerald-50/40 dark:bg-emerald-950/20 dark:border-emerald-800/40 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
          <CheckCircle className="w-4 h-4" />
        </div>
        <div>
          <div className="text-xs font-bold text-foreground">
            {copy.noActionsTitle}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {copy.noActionsDescription}
          </div>
        </div>
      </div>
    );
  }

  const getSeverityBadge = (severity: ProposedClinicalAction['severity']) => {
    switch (severity) {
      case 'critical':
        return (
          <Badge variant="destructive" className="text-[10px] flex items-center gap-1">
            <ShieldAlert className="w-3 h-3" />
            {copy.severities.critical}
          </Badge>
        );
      case 'important':
        return (
          <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            {copy.severities.important}
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="text-[10px] flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#C59B48]" />
            {copy.severities.advisory}
          </Badge>
        );
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/40 dark:from-emerald-950/30 dark:via-background dark:to-amber-950/20 p-5 space-y-4 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/60 dark:border-emerald-900/60 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#1C3B2B] text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5 text-[#C59B48]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#1C3B2B] dark:text-emerald-400">
                {copy.bannerTitle}
              </h3>
              <Badge variant="outline" className="text-[10px] border-[#C59B48]/50 text-[#C59B48] bg-amber-500/10 font-medium">
                {copy.advisoryBadge}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {copy.bannerSubtitle}
            </p>
          </div>
        </div>

        <Badge variant="secondary" className="text-xs px-2.5 py-0.5 shrink-0 self-start sm:self-center font-mono">
          {actions.length} {isAr ? 'بروتوكولات نشطة' : 'Active Protocols'}
        </Badge>
      </div>

      {/* Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {actions.map((act) => (
          <div
            key={act.ruleId}
            className={`p-3.5 rounded-xl border transition-all ${
              act.severity === 'critical'
                ? 'bg-rose-50/50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50'
                : act.severity === 'important'
                ? 'bg-amber-50/40 border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-900/40'
                : 'bg-white/80 border-slate-200/90 dark:bg-card dark:border-border'
            }`}
          >
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="font-bold text-xs text-foreground">
                {isAr ? act.titleAr : act.titleEn}
              </div>
              {getSeverityBadge(act.severity)}
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3 mb-2.5">
              {isAr ? act.descriptionAr : act.descriptionEn}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-muted/80 text-[11px]">
              <div className="text-muted-foreground font-mono">
                <span className="font-medium text-foreground">{copy.matchedConditionPrefix}</span> {act.matchedCondition}
              </div>

              {act.dietaryTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {act.dietaryTags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-medium"
                    >
                      <Tag className="w-2.5 h-2.5" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
