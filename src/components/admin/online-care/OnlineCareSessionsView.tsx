'use client';

import React, { useState, useTransition } from 'react';
import {
  Video,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { OnlineCareSessionCard } from './OnlineCareSessionCard';
import type {
  OnlineCareSession,
  CareSessionStatus,
} from '@/modules/care/domain/care-session.types';
import type { OnlineCareDayView } from '@/actions/online-care';
import { updateOnlineCareSessionStatusAction } from '@/actions/online-care';

interface Props {
  initialData: OnlineCareDayView;
}

export function OnlineCareSessionsView({ initialData }: Props) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;

  const [sessions, setSessions] = useState<OnlineCareSession[]>(initialData.sessions);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleUpdateStatus = (appointmentId: string, newStatus: CareSessionStatus) => {
    setErrorBanner(null);
    const previousSessions = [...sessions];

    setSessions((prev) =>
      prev.map((s) => (s.id === appointmentId ? { ...s, status: newStatus } : s))
    );

    startTransition(async () => {
      const res = await updateOnlineCareSessionStatusAction(appointmentId, newStatus);
      if (!res.success) {
        setSessions(previousSessions);
        setErrorBanner(res.error || copy.errors.updateStatusFailed);
      }
    });
  };

  const filteredSessions = sessions.filter((s) => {
    if (filterStatus === 'all') return true;
    if (filterStatus === 'upcoming') {
      return s.status === 'scheduled' || s.status === 'waiting' || s.status === 'in_consultation';
    }
    if (filterStatus === 'completed') return s.status === 'completed';
    return s.status === filterStatus;
  });

  const total = sessions.length;
  const completed = sessions.filter((s) => s.status === 'completed').length;
  const upcoming = sessions.filter(
    (s) => s.status === 'scheduled' || s.status === 'waiting' || s.status === 'in_consultation'
  ).length;

  return (
    <div className="space-y-3.5">
      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {locale === 'en' ? 'Total Sessions Today' : 'إجمالي الجلسات اليوم'}
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">{total}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
            <Video className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {locale === 'en' ? 'Upcoming Sessions' : 'جلسات قادمة'}
            </div>
            <div className="text-xl font-bold font-mono text-blue-600 mt-0.5">{upcoming}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Clock className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {locale === 'en' ? 'Completed Sessions' : 'جلسات مكتملة'}
            </div>
            <div className="text-xl font-bold font-mono text-emerald-600 mt-0.5">{completed}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-4.5 h-4.5" />
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2">
        <button
          type="button"
          onClick={() => setFilterStatus('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            filterStatus === 'all'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {locale === 'en' ? `All (${total})` : `الكل (${total})`}
        </button>
        <button
          type="button"
          onClick={() => setFilterStatus('upcoming')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            filterStatus === 'upcoming'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {locale === 'en' ? `Upcoming (${upcoming})` : `القادمة (${upcoming})`}
        </button>
        <button
          type="button"
          onClick={() => setFilterStatus('completed')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            filterStatus === 'completed'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {locale === 'en' ? `Completed (${completed})` : `المكتملة (${completed})`}
        </button>
      </div>

      {/* Sessions Grid */}
      {filteredSessions.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 bg-white space-y-2">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Video className="w-5 h-5" />
          </div>
          <div className="font-bold text-slate-700 text-sm">{copy.online.sessions.empty}</div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {copy.online.sessions.subtitle}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSessions.map((session) => (
            <OnlineCareSessionCard
              key={session.id}
              session={session}
              onUpdateStatus={handleUpdateStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
}
