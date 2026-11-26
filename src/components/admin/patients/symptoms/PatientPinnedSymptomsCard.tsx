'use client';

import React, { useState, useTransition } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  PinOff,
  User,
  Calendar,
  Loader2,
  Sparkles,
  ShieldAlert,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getSymptomsCopy } from '@/copy/symptoms';
import type { PinnedSymptomsSnapshot } from '@/modules/assessments/domain/symptoms-complaint.types';
import { Badge } from '@/components/ui/badge';
import { PatientDossierSectionCard } from '@/components/admin/patients/PatientDossierSectionCard';
import { unpinPatientSymptomsAction } from '@/modules/assessments/application/pin-patient-symptoms.action';

export interface PatientPinnedSymptomsCardProps {
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedSymptomsSnapshot | null;
  readonly locale?: AdminUiLocale;
}

function getSeverityBadgeClass(severity: number | string | null | undefined): string {
  const num = typeof severity === 'number' ? severity : parseFloat(String(severity || '0'));
  if (isNaN(num) || num <= 0) return 'bg-slate-100 text-slate-700 border-slate-200';
  if (num <= 3) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (num <= 6) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200 font-extrabold';
}

export function PatientPinnedSymptomsCard({
  patientId,
  pinnedSnapshot,
  locale = 'ar',
}: PatientPinnedSymptomsCardProps): React.ReactElement {
  const copy = getSymptomsCopy(locale);
  const [isPending, startTransition] = useTransition();
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUnpin = () => {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await unpinPatientSymptomsAction({ patientId });
        if (!res.success) throw new Error(res.messageEn);
        setShowConfirm(false);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : copy.messages.unpinError);
      }
    });
  };

  return (
    <PatientDossierSectionCard
      title={copy.pinnedCard.cardTitle}
      subtitle={copy.pinnedCard.cardSubtitle}
      icon={<Activity className="w-4 h-4 text-rose-600" />}
      tone="rose"
      badge={
        pinnedSnapshot ? (
          <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[11px] font-bold">
            {copy.pinnedCard.pinnedBadge} · {pinnedSnapshot.items.length}{' '}
            {locale === 'ar' ? 'أعراض' : 'symptoms'}
          </Badge>
        ) : undefined
      }
    >
      {!pinnedSnapshot ? (
        <div className="py-6 px-4 text-center rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200 space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-slate-800">{copy.pinnedCard.noPinnedTitle}</h4>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
              {copy.pinnedCard.noPinnedDesc}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Header Metadata Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white rounded-xl border border-slate-100 shadow-2xs">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {pinnedSnapshot.submittedAt && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{String(pinnedSnapshot.submittedAt).slice(0, 10)}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 font-medium">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {copy.pinnedCard.pinnedMeta(
                    pinnedSnapshot.pinnedBy,
                    String(pinnedSnapshot.pinnedAt).slice(0, 10)
                  )}
                </span>
              </span>
            </div>

            {/* Unpin Action with Confirmation */}
            <div className="relative">
              {!showConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                >
                  <PinOff className="w-3 h-3" />
                  <span>{copy.pinnedCard.unpinButton}</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 p-1 rounded-lg">
                  <span className="text-[11px] text-rose-900 font-bold px-1.5">
                    {copy.pinnedCard.unpinConfirmTitle}?
                  </span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleUnpin}
                    className="px-2 py-0.5 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 rounded transition"
                  >
                    {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : copy.pinnedCard.confirmUnpin}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirm(false)}
                    className="px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-white rounded transition"
                  >
                    {copy.pinnedCard.cancel}
                  </button>
                </div>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Chief Complaints Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {pinnedSnapshot.items.map((item) => {
              const severityBadgeStyle = getSeverityBadgeClass(item.severity);
              return (
                <div
                  key={item.order}
                  className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5 shadow-2xs relative overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-rose-50 text-rose-700 font-black text-[11px]">
                      {item.order}
                    </span>
                    {item.severity != null && (
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${severityBadgeStyle}`}>
                        {copy.table.severityBadge(item.severity)}
                      </span>
                    )}
                  </div>

                  <div>
                    <h5 className="text-xs font-black text-slate-900 leading-snug">
                      {item.symptom}
                    </h5>
                  </div>

                  {item.duration && (
                    <div className="text-[11px] text-slate-600 flex items-start gap-1.5">
                      <Clock className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-500">{copy.pinnedCard.durationLabel}: </span>
                        <span>{item.duration}</span>
                      </div>
                    </div>
                  )}

                  {item.aggravatingFactors && (
                    <div className="text-[11px] text-slate-600 flex items-start gap-1.5 bg-rose-50/50 p-1.5 rounded-lg border border-rose-100">
                      <ShieldAlert className="w-3 h-3 text-rose-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-rose-900">{copy.pinnedCard.aggravatingLabel}: </span>
                        <span className="text-rose-950">{item.aggravatingFactors}</span>
                      </div>
                    </div>
                  )}

                  {item.relievingFactors && (
                    <div className="text-[11px] text-slate-600 flex items-start gap-1.5 bg-emerald-50/50 p-1.5 rounded-lg border border-emerald-100">
                      <Sparkles className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-emerald-900">{copy.pinnedCard.relievingLabel}: </span>
                        <span className="text-emerald-950">{item.relievingFactors}</span>
                      </div>
                    </div>
                  )}

                  {item.notes && (
                    <div className="text-[11px] text-slate-500 italic border-t border-slate-100 pt-1.5">
                      {item.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* General Remarks If Present */}
          {pinnedSnapshot.generalRemarks && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <span className="font-bold text-slate-900">{copy.pinnedCard.remarksTitle}: </span>
              <p className="leading-relaxed whitespace-pre-wrap">{pinnedSnapshot.generalRemarks}</p>
            </div>
          )}
        </div>
      )}
    </PatientDossierSectionCard>
  );
}
