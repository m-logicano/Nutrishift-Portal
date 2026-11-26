import React from 'react';
import {
  CalendarCheck2,
  CalendarClock,
  Crown,
  ShieldCheck,
} from 'lucide-react';
import type { PatientDoc } from '@/lib/erpnext/types';
import type {
  PatientClinicalFlags,
  PatientVisitKpiSummary,
  SubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { formatTime12h } from '@/lib/formatters/time';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { Card, CardContent } from '@/components/ui/card';

export interface PatientOverviewKpiStripProps {
  readonly profile: PatientDoc;
  readonly visitKpis: PatientVisitKpiSummary;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
  readonly locale: AdminUiLocale;
}

function getSubscriptionSubtitle(
  snapshot: SubscriptionExpirySnapshot,
  copy: PatientProfileCopy['kpis']
): { text: string; toneClass: string } {
  if (snapshot.state === 'free') {
    return { text: copy.subscriptionFreeHint, toneClass: 'text-slate-500' };
  }
  if (snapshot.state === 'expired') {
    return { text: copy.subscriptionExpiredHint, toneClass: 'text-rose-700 font-bold' };
  }
  if (snapshot.state === 'expiring_soon' && snapshot.daysRemaining !== null) {
    return {
      text: copy.subscriptionExpiringSoon(snapshot.daysRemaining),
      toneClass: 'text-amber-700 font-bold',
    };
  }
  if (snapshot.state === 'active' && snapshot.daysRemaining !== null) {
    return {
      text: copy.subscriptionActiveDays(snapshot.daysRemaining),
      toneClass: 'text-emerald-700 font-semibold',
    };
  }
  return { text: copy.subscriptionNoExpiryHint, toneClass: 'text-emerald-700 font-semibold' };
}

/**
 * 4-card Clinical KPI Summary Strip displayed at the top of the Patient Profile overview.
 */
export function PatientOverviewKpiStrip({
  profile,
  visitKpis,
  subscriptionSnapshot,
  clinicalFlags,
  locale,
}: PatientOverviewKpiStripProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).kpis;
  const subSubtitle = getSubscriptionSubtitle(subscriptionSnapshot, copy);
  const nextAppt = visitKpis.nextAppointment;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* KPI 1: Total & Completed Visits */}
      <Card className="bg-white border-slate-200/90 rounded-2xl shadow-2xs hover:border-emerald-200 transition">
        <CardContent className="p-4.5 flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-bold text-slate-500">{copy.visitsTitle}</div>
            <div className="text-2xl font-black text-slate-950 font-mono leading-none">
              {visitKpis.totalVisits}
            </div>
            <div className="text-[11px] text-slate-600 font-medium flex flex-wrap items-center gap-1.5">
              <span className="text-emerald-700 font-bold">
                {copy.visitsCompletedSubtitle(visitKpis.completedVisits)}
              </span>
              {visitKpis.cancelledOrNoShowVisits > 0 && (
                <span className="text-rose-600">
                  • {copy.visitsCancelledSuffix(visitKpis.cancelledOrNoShowVisits)}
                </span>
              )}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#1C3B2B] shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
        </CardContent>
      </Card>

      {/* KPI 2: Next Scheduled Visit */}
      <Card className="bg-white border-slate-200/90 rounded-2xl shadow-2xs hover:border-emerald-200 transition">
        <CardContent className="p-4.5 flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-bold text-slate-500">{copy.nextVisitTitle}</div>
            {nextAppt ? (
              <>
                <div className="text-sm font-black text-slate-950 font-mono truncate">
                  {formatDateDDMMYYYY(nextAppt.date)}
                  {nextAppt.time ? ` • ${formatTime12h(nextAppt.time, { locale })}` : ''}
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold truncate">
                  {nextAppt.practitionerName || nextAppt.appointmentType || nextAppt.status}
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-slate-700">{copy.noUpcomingVisit}</div>
                <div className="text-[11px] text-slate-500 font-medium">
                  {visitKpis.lastCompletedDate
                    ? copy.lastVisitLabel(formatDateDDMMYYYY(visitKpis.lastCompletedDate))
                    : copy.noCompletedVisitsYet}
                </div>
              </>
            )}
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-700 shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
        </CardContent>
      </Card>

      {/* KPI 3: Subscription Tier & Countdown */}
      <Card className="bg-white border-slate-200/90 rounded-2xl shadow-2xs hover:border-amber-200 transition">
        <CardContent className="p-4.5 flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-bold text-slate-500">{copy.subscriptionTitle}</div>
            <div>
              <SubscriptionStatusBadge
                tier={subscriptionSnapshot.tier}
                status={subscriptionSnapshot.isExpired ? 'expired' : undefined}
                daysRemaining={subscriptionSnapshot.daysRemaining ?? undefined}
                isExpiringSoon={subscriptionSnapshot.isExpiringSoon}
                size="sm"
                locale={locale}
              />
            </div>
            <div className={`text-[11px] truncate ${subSubtitle.toneClass}`}>
              {subSubtitle.text}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-700 shrink-0">
            <Crown className="w-5 h-5" />
          </div>
        </CardContent>
      </Card>

      {/* KPI 4: Insurance & Clinical Safety Status */}
      <Card className="bg-white border-slate-200/90 rounded-2xl shadow-2xs hover:border-emerald-200 transition">
        <CardContent className="p-4.5 flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-bold text-slate-500">{copy.coverageTitle}</div>
            <div className="text-sm font-black text-slate-950 truncate">
              {clinicalFlags.hasInsurance
                ? profile.custom_insurance_company || copy.insuredLabel
                : copy.selfPayLabel}
            </div>
            <div
              className={`text-[11px] font-semibold truncate ${
                clinicalFlags.hasAllergies ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {clinicalFlags.hasAllergies ? copy.allergyFlagged : copy.noAllergiesFlagged}
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              clinicalFlags.hasInsurance
                ? 'bg-teal-50 border-teal-100 text-teal-700'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
