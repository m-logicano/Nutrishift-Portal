'use client';

import React, { useState, useTransition } from 'react';
import {
  UtensilsCrossed,
  AlertTriangle,
  Calendar,
  Flame,
  PinOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getFoodRecallCopy } from '@/copy/food-recall';
import type { PinnedFoodRecallSnapshot } from '@/modules/assessments/domain/food-recall.types';
import { Badge } from '@/components/ui/badge';
import { PatientDossierSectionCard } from '@/components/admin/patients/PatientDossierSectionCard';
import { unpinPatientFoodRecallAction } from '@/modules/assessments/application/pin-patient-food-recall.action';

export interface PatientPinnedFoodRecallCardProps {
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedFoodRecallSnapshot | null;
  readonly locale?: AdminUiLocale;
  readonly onNavigateToAssessments?: () => void;
}

export function PatientPinnedFoodRecallCard({
  patientId,
  pinnedSnapshot,
  locale = 'ar',
  onNavigateToAssessments,
}: PatientPinnedFoodRecallCardProps): React.ReactElement {
  const copy = getFoodRecallCopy(locale);
  const [isPending, startTransition] = useTransition();
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight;

  const handleUnpin = () => {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await unpinPatientFoodRecallAction({ patientId });
        if (!res.success) throw new Error(res.messageEn);
        setShowConfirm(false);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : copy.messages.unpinError);
      }
    });
  };

  const scopeLabel = pinnedSnapshot?.recallScope
    ? copy.scopes[pinnedSnapshot.recallScope] ?? pinnedSnapshot.recallScope
    : '';

  return (
    <PatientDossierSectionCard
      title={copy.pinnedCard.cardTitle}
      subtitle={copy.pinnedCard.cardSubtitle}
      icon={<UtensilsCrossed className="w-4 h-4 text-emerald-700" />}
      tone="emerald"
      badge={
        pinnedSnapshot ? (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[11px] font-bold">
            {copy.table.pinnedBadge} · {scopeLabel}
          </Badge>
        ) : undefined
      }
    >
      {!pinnedSnapshot ? (
        <div className="py-6 px-4 text-center rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200 space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-slate-800">{copy.pinnedCard.noPinnedTitle}</h4>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
              {copy.pinnedCard.noPinnedDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToAssessments}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <span>{copy.pinnedCard.goToRecalls}</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Header Metadata Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{pinnedSnapshot.dateRange}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-500">
                {pinnedSnapshot.recordedDays} {copy.filters.allScopes ? 'أيام' : 'days'}
              </span>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={() => setShowConfirm(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 hover:text-rose-800 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors cursor-pointer"
            >
              <PinOff className="w-3 h-3" />
              <span>{copy.pinnedCard.unpinButton}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Daily Average Macronutrients Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-xl bg-amber-50/60 border border-amber-100 p-2.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-amber-800">
                <Flame className="w-3 h-3 text-amber-600" />
                <span>{copy.modal.calories}</span>
              </div>
              <div className="mt-1 text-base font-extrabold text-amber-900 font-mono">
                {pinnedSnapshot.avgCaloriesKcal}
              </div>
              <div className="text-[10px] text-amber-600/80 font-medium">{copy.units.kcal}</div>
            </div>

            <div className="rounded-xl bg-blue-50/60 border border-blue-100 p-2.5 text-center">
              <div className="text-[11px] font-semibold text-blue-800">{copy.modal.protein}</div>
              <div className="mt-1 text-base font-extrabold text-blue-900 font-mono">
                {pinnedSnapshot.avgProteinG}
              </div>
              <div className="text-[10px] text-blue-600/80 font-medium">{copy.units.grams}</div>
            </div>

            <div className="rounded-xl bg-amber-50/40 border border-amber-200/60 p-2.5 text-center">
              <div className="text-[11px] font-semibold text-amber-800">{copy.modal.carbs}</div>
              <div className="mt-1 text-base font-extrabold text-amber-900 font-mono">
                {pinnedSnapshot.avgCarbsG}
              </div>
              <div className="text-[10px] text-amber-600/80 font-medium">{copy.units.grams}</div>
            </div>

            <div className="rounded-xl bg-rose-50/50 border border-rose-100 p-2.5 text-center">
              <div className="text-[11px] font-semibold text-rose-800">{copy.modal.fat}</div>
              <div className="mt-1 text-base font-extrabold text-rose-900 font-mono">
                {pinnedSnapshot.avgFatG}
              </div>
              <div className="text-[10px] text-rose-600/80 font-medium">{copy.units.grams}</div>
            </div>

            <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 p-2.5 text-center col-span-2 sm:col-span-1">
              <div className="text-[11px] font-semibold text-emerald-800">{copy.modal.fiber}</div>
              <div className="mt-1 text-base font-extrabold text-emerald-900 font-mono">
                {pinnedSnapshot.avgFiberG}
              </div>
              <div className="text-[10px] text-emerald-600/80 font-medium">{copy.units.grams}</div>
            </div>
          </div>

          {/* Macro Split Progress Bar */}
          <div className="rounded-xl bg-[#F9F8F6] border border-slate-100 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>{copy.macroDistribution.title}</span>
              <span className="text-[11px] text-slate-500 font-normal">
                {copy.macroDistribution.formula}
              </span>
            </div>

            <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${pinnedSnapshot.macroSplitPct.proteinPct}%` }}
                className="bg-blue-600 transition-all duration-300"
                title={`${copy.modal.protein}: ${pinnedSnapshot.macroSplitPct.proteinPct}%`}
              />
              <div
                style={{ width: `${pinnedSnapshot.macroSplitPct.carbsPct}%` }}
                className="bg-amber-500 transition-all duration-300"
                title={`${copy.modal.carbs}: ${pinnedSnapshot.macroSplitPct.carbsPct}%`}
              />
              <div
                style={{ width: `${pinnedSnapshot.macroSplitPct.fatPct}%` }}
                className="bg-rose-500 transition-all duration-300"
                title={`${copy.modal.fat}: ${pinnedSnapshot.macroSplitPct.fatPct}%`}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 pt-0.5">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
                <span>{copy.modal.protein} ({pinnedSnapshot.macroSplitPct.proteinPct}%)</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                <span>{copy.modal.carbs} ({pinnedSnapshot.macroSplitPct.carbsPct}%)</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                <span>{copy.modal.fat} ({pinnedSnapshot.macroSplitPct.fatPct}%)</span>
              </span>
            </div>
          </div>

          {/* Top 3 Nutritional Defects */}
          {pinnedSnapshot.topDefects.length > 0 && (
            <div className="rounded-xl bg-amber-50/40 border border-amber-200/60 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{copy.modal.defectsTitle}</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {pinnedSnapshot.topDefects.map((defect, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-amber-600 font-bold mt-0.5">•</span>
                    <span>{defect}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Footer Metadata */}
          <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-2 px-1">
            <span>
              {copy.pinnedCard.pinnedBy}: <strong className="text-slate-600">{pinnedSnapshot.pinnedBy}</strong>
            </span>
            <span>
              {copy.pinnedCard.pinnedAt}: {pinnedSnapshot.pinnedAt.substring(0, 10)}
            </span>
          </div>

          {/* Unpin Confirmation Modal */}
          {showConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
              <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl border border-slate-100 space-y-4">
                <h4 className="text-sm font-bold text-slate-900">
                  {copy.pinnedCard.unpinConfirmTitle}
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {copy.pinnedCard.unpinConfirmDesc}
                </p>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setShowConfirm(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    {copy.pinnedCard.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleUnpin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer"
                  >
                    {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{copy.pinnedCard.confirm}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </PatientDossierSectionCard>
  );
}
