'use client';

import React, { useMemo, useState, useTransition } from 'react';
import {
  Stethoscope,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  UserCheck,
} from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { CARE_CONFIG } from '@/config/care';
import { CareSessionCard } from '@/components/admin/care/CareSessionCard';
import { updateCareSessionStatusAction } from '@/actions/care';
import type {
  ClinicCareSession,
  CareModality,
  CareSessionStatus,
} from '@/modules/care/domain/care-session.types';

export interface PractitionerOption {
  id: string;
  name: string;
}

interface Props {
  initialSessions: ClinicCareSession[];
  branches: string[];
  practitioners: PractitionerOption[];
  initialBranch?: string;
  initialPractitioner?: string;
}

export function ClinicSessionsView({
  initialSessions,
  branches,
  practitioners,
  initialBranch = 'all',
  initialPractitioner = 'all',
}: Props) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;

  const [sessions, setSessions] = useState<ClinicCareSession[]>(initialSessions);
  const [branchFilter, setBranchFilter] = useState<string>(initialBranch);
  const [practitionerFilter, setPractitionerFilter] =
    useState<string>(initialPractitioner);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleUpdateStatus = (
    sessionId: string,
    newStatus: CareSessionStatus,
    modality: CareModality
  ) => {
    setErrorBanner(null);
    const snapshot = [...sessions];

    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, status: newStatus } : s))
    );

    startTransition(async () => {
      const res = await updateCareSessionStatusAction(
        sessionId,
        newStatus,
        modality
      );
      if (!res.success) {
        setSessions(snapshot);
        setErrorBanner(res.error || copy.errors.updateStatusFailed);
      }
    });
  };

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (branchFilter !== 'all' && s.branchName !== branchFilter) return false;
      if (
        practitionerFilter !== 'all' &&
        s.practitionerId !== practitionerFilter &&
        s.practitionerName !== practitionerFilter
      ) {
        return false;
      }
      if (statusFilter === 'active') {
        return (
          s.status === 'scheduled' ||
          s.status === 'waiting' ||
          s.status === 'in_consultation'
        );
      }
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [sessions, branchFilter, practitionerFilter, statusFilter]);

  const totalCount = sessions.length;
  const activeCount = sessions.filter(
    (s) =>
      s.status === 'scheduled' ||
      s.status === 'waiting' ||
      s.status === 'in_consultation'
  ).length;
  const completedCount = sessions.filter(
    (s) => s.status === 'completed'
  ).length;

  return (
    <div className="space-y-6">
      {errorBanner && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {locale === 'en'
                ? 'Total Clinic Visits Today'
                : 'إجمالي كشوفات العيادة اليوم'}
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {totalCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
            <Stethoscope className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {locale === 'en' ? 'Active / Waiting' : 'قيد الانتظار والكشف'}
            </div>
            <div className="text-2xl font-bold font-mono text-amber-600 mt-1">
              {activeCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {copy.clinic.sessions.completed}
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
              {completedCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters Toolbar: Branch & Practitioner & Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Branch Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>{copy.clinic.sessions.branchFilterLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => setBranchFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                branchFilter === 'all'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {copy.clinic.sessions.allBranches}
            </button>
            {branches.map((branch) => (
              <button
                key={branch}
                type="button"
                onClick={() => setBranchFilter(branch)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                  branchFilter === branch
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {branch}
              </button>
            ))}
          </div>

          {/* Practitioner Filter Select */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="clinic-practitioner-filter"
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-700"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{copy.clinic.sessions.practitionerFilterLabel}</span>
            </label>
            <select
              id="clinic-practitioner-filter"
              value={practitionerFilter}
              onChange={(e) => setPractitionerFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">{copy.clinic.sessions.allPractitioners}</option>
              {practitioners.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-2 border-t border-slate-100 pt-3 flex-wrap">
          {[
            {
              key: 'all',
              label:
                locale === 'en' ? `All (${totalCount})` : `الكل (${totalCount})`,
            },
            {
              key: 'active',
              label:
                locale === 'en'
                  ? `Active (${activeCount})`
                  : `الانتظار والجاري (${activeCount})`,
            },
            {
              key: 'completed',
              label: `${copy.clinic.sessions.completed} (${completedCount})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === tab.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Consultations List */}
      {filteredSessions.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-slate-200 bg-white space-y-2 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 mx-auto">
            <Stethoscope className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            {copy.clinic.sessions.title}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {copy.clinic.sessions.empty}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredSessions.map((session) => (
            <CareSessionCard
              key={session.id}
              session={{
                ...session,
                modality: CARE_CONFIG.modalities.clinic,
              }}
              onUpdateStatus={handleUpdateStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
}
