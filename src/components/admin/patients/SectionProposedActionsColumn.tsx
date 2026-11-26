'use client';

import React from 'react';
import { Sparkles, AlertCircle, ShieldAlert, Tag, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import type { ProposedClinicalAction } from '@/modules/clinical-actions/domain/clinical-action.types';

export interface SectionProposedActionsColumnProps {
  readonly actions: ProposedClinicalAction[];
  readonly locale?: AdminUiLocale;
  readonly copy?: PatientProfileCopy['dossier']['sectionActions'];
}

function resolveSeverityBadge(
  severity: ProposedClinicalAction['severity'],
  copy: PatientProfileCopy['dossier']['sectionActions']
): React.ReactElement {
  switch (severity) {
    case 'critical':
      return (
        <Badge variant="destructive" className="text-[10px] flex items-center gap-1 font-bold">
          <ShieldAlert className="w-3 h-3" />
          <span>{copy.severities.critical}</span>
        </Badge>
      );
    case 'important':
      return (
        <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] flex items-center gap-1 font-bold">
          <AlertCircle className="w-3 h-3" />
          <span>{copy.severities.important}</span>
        </Badge>
      );
    default:
      return (
        <Badge
          variant="outline"
          className="border-emerald-300 text-emerald-800 bg-emerald-50/80 text-[10px] flex items-center gap-1 font-semibold"
        >
          <Sparkles className="w-3 h-3 text-[#C59B48]" />
          <span>{copy.severities.advisory}</span>
        </Badge>
      );
  }
}

export function SectionProposedActionsColumn({
  actions,
  locale = 'ar',
  copy,
}: SectionProposedActionsColumnProps): React.ReactElement {
  const resolvedCopy = copy ?? getPatientProfileCopy(locale).dossier.sectionActions;
  const isAr = locale !== 'en';
  const hasActions = actions.length > 0;

  return (
    <div className="space-y-3">
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#C59B48] shrink-0" />
          <h4 className="text-[11px] font-extrabold text-[#1C3B2B] leading-tight">
            {resolvedCopy.columnTitle}
          </h4>
        </div>
        <Badge
          variant={hasActions ? 'secondary' : 'outline'}
          className={`text-[10px] font-mono px-1.5 py-0 shrink-0 ${
            hasActions
              ? 'bg-amber-100/80 text-amber-900 border-amber-200'
              : 'text-slate-400 border-slate-200'
          }`}
        >
          {actions.length}
        </Badge>
      </div>

      {/* Active Actions List */}
      {hasActions ? (
        <div className="space-y-2.5">
          {actions.map((act) => {
            const title = isAr ? act.titleAr : act.titleEn;
            const description = isAr ? act.descriptionAr : act.descriptionEn;
            const cardTone =
              act.severity === 'critical'
                ? 'bg-rose-50/60 border-rose-200/90 text-rose-950'
                : act.severity === 'important'
                ? 'bg-amber-50/50 border-amber-200/90 text-amber-950'
                : 'bg-emerald-50/40 border-emerald-200/80 text-emerald-950';

            return (
              <div
                key={act.ruleId}
                className={`p-3 rounded-xl border transition-all text-start space-y-2 ${cardTone}`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="font-extrabold text-xs leading-snug">{title}</span>
                  <div className="shrink-0">{resolveSeverityBadge(act.severity, resolvedCopy)}</div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-700/90">{description}</p>

                <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                  <span className="font-mono text-slate-500">
                    <span className="font-semibold text-slate-600">{resolvedCopy.conditionPrefix}</span>{' '}
                    {act.matchedCondition}
                  </span>

                  {act.dietaryTags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {act.dietaryTags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[9px] font-medium bg-white/90 text-slate-700 border border-slate-200/60"
                        >
                          <Tag className="w-2 h-2 text-slate-400" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty Reassuring State */
        <div className="rounded-xl border border-dashed border-slate-200/90 bg-slate-50/60 p-3.5 text-center space-y-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
          <div className="text-[11px] font-bold text-slate-700">{resolvedCopy.noActionsTitle}</div>
          <p className="text-[10px] text-slate-400 leading-normal">
            {resolvedCopy.noActionsDescription}
          </p>
        </div>
      )}
    </div>
  );
}
