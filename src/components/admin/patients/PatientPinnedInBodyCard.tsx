'use client';

import React, { useState, useTransition } from 'react';
import { Activity, Calendar, PinOff, ArrowRight, ArrowLeft, Loader2, Gauge } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PinnedInBodySnapshot } from '@/modules/service-reports/domain/pinned-inbody.types';
import { unpinPatientInBodyAction } from '@/actions/inbody-capture';
import { Badge } from '@/components/ui/badge';
import { PatientDossierSectionCard } from './PatientDossierSectionCard';

export interface PatientPinnedInBodyCardProps {
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedInBodySnapshot | null;
  readonly locale?: AdminUiLocale;
  readonly onNavigateToInBody?: () => void;
}

export function PatientPinnedInBodyCard({
  patientId,
  pinnedSnapshot,
  locale = 'ar',
  onNavigateToInBody,
}: PatientPinnedInBodyCardProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).dossier.nutritionProfile.pinnedInBody;
  const [isPending, startTransition] = useTransition();
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight;

  const handleUnpin = () => {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await unpinPatientInBodyAction({ patientId });
        if (!res.success) throw new Error(res.error || 'Failed to unpin baseline');
        setShowConfirm(false);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Error unpinning baseline.');
      }
    });
  };

  return (
    <PatientDossierSectionCard
      title={copy.title}
      subtitle={copy.subtitle}
      icon={<Gauge className="w-4 h-4 text-emerald-700" />}
      tone="emerald"
      badge={
        pinnedSnapshot ? (
          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[11px] font-bold">
            {pinnedSnapshot.deviceModel} · {pinnedSnapshot.assessedAt.slice(0, 10)}
          </Badge>
        ) : undefined
      }
    >
      {!pinnedSnapshot ? (
        <div className="py-6 px-4 text-center rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200 space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-slate-800">
              {locale === 'ar' ? 'لا يوجد قياس InBody مرجعي مثبت' : 'No Pinned InBody Baseline'}
            </h4>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
              {locale === 'ar'
                ? 'يمكنك تثبيت أي فحص من سجل InBody ليكون أساس المقارنة المرجعية لتطور الحالة.'
                : 'You can pin any measurement from the InBody ledger to act as the longitudinal reference baseline.'}
            </p>
          </div>
          {onNavigateToInBody && (
            <button
              type="button"
              onClick={onNavigateToInBody}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <span>{copy.viewInBodyTab}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top Bar with Date, Device and Unpin */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{pinnedSnapshot.assessedAt}</span>
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-500 font-medium">
                {copy.deviceLabel}: {pinnedSnapshot.deviceModel}
              </span>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={() => setShowConfirm(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 hover:text-rose-800 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors cursor-pointer"
            >
              <PinOff className="w-3 h-3" />
              <span>{copy.unpinButton}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Confirm Unpin Banner */}
          {showConfirm && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
              <p className="text-xs text-rose-800 font-semibold">
                {locale === 'ar'
                  ? 'هل أنت متأكد من إلغاء تثبيت هذا الفحص المرجعي؟'
                  : 'Are you sure you want to unpin this baseline measurement?'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleUnpin}
                  className="px-3 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{locale === 'ar' ? 'تأكيد الإلغاء' : 'Confirm Unpin'}</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setShowConfirm(false)}
                  className="px-3 py-1 bg-white border border-slate-200 text-slate-700 rounded text-xs font-medium hover:bg-slate-50 cursor-pointer"
                >
                  {locale === 'ar' ? 'تراجع' : 'Cancel'}
                </button>
              </div>
            </div>
          )}

          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            <div className="p-2.5 bg-stone-50 rounded-lg border border-stone-100 text-center">
              <div className="text-[10px] text-stone-500 font-medium">{copy.weight}</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {pinnedSnapshot.weightKg} <span className="text-[10px] font-normal">kg</span>
              </div>
            </div>
            <div className="p-2.5 bg-stone-50 rounded-lg border border-stone-100 text-center">
              <div className="text-[10px] text-stone-500 font-medium">{copy.smm}</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {pinnedSnapshot.smmKg ?? '—'} <span className="text-[10px] font-normal">kg</span>
              </div>
            </div>
            <div className="p-2.5 bg-stone-50 rounded-lg border border-stone-100 text-center">
              <div className="text-[10px] text-stone-500 font-medium">{copy.pbf}</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {pinnedSnapshot.pbf ?? '—'} <span className="text-[10px] font-normal">%</span>
              </div>
            </div>
            <div className="p-2.5 bg-stone-50 rounded-lg border border-stone-100 text-center">
              <div className="text-[10px] text-stone-500 font-medium">{copy.bmi}</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {pinnedSnapshot.bmi ?? '—'}
              </div>
            </div>
            <div className="p-2.5 bg-stone-50 rounded-lg border border-stone-100 text-center">
              <div className="text-[10px] text-stone-500 font-medium">{copy.visceralFat}</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {pinnedSnapshot.visceralFatLevel ?? '—'}
              </div>
            </div>
            <div className="p-2.5 bg-stone-50 rounded-lg border border-stone-100 text-center">
              <div className="text-[10px] text-stone-500 font-medium">{copy.bmr}</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {pinnedSnapshot.bmrKcal ?? '—'} <span className="text-[10px] font-normal">kcal</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </PatientDossierSectionCard>
  );
}
