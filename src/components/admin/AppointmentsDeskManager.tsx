'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  CalendarDays,
  PlusCircle,
  Building2,
  CalendarPlus,
  Clock,
  CalendarCheck2,
  Sparkles,
} from 'lucide-react';
import { AppointmentsDirectory } from './AppointmentsDirectory';
import { QuickBookingForm } from './QuickBookingForm';
import { QuickAppointmentDialog } from './QuickAppointmentDialog';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getAppointmentsListAction } from '@/actions/admin';
import { getClinicToday } from '@/lib/timezone';
import { formatTimeRange12h } from '@/lib/formatters/time';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { BookingSuccessData } from './BookingSuccessView';

interface Props {
  defaults: ClinicDefaults;
  initialAppointments: TodayAppointmentItem[];
}

export function AppointmentsDeskManager({ defaults, initialAppointments }: Props) {
  const { t, locale } = useSafeLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Active view tab: 'directory' or 'booking'
  const currentTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'directory' | 'booking'>(
    currentTabParam === 'booking' ? 'booking' : 'directory'
  );

  // Quick Appointment Modal state (accessible anywhere in the desk)
  const [quickDialogOpen, setQuickDialogOpen] = useState(false);
  const [appointments, setAppointments] = useState<TodayAppointmentItem[]>(initialAppointments);

  useEffect(() => {
    if (currentTabParam === 'booking' || currentTabParam === 'directory') {
      setActiveTab(currentTabParam);
    }
  }, [currentTabParam]);

  const switchTab = (tab: 'directory' | 'booking') => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleAppointmentBooked = async (booking: BookingSuccessData) => {
    // Refresh today's appointments so directory updates immediately
    try {
      const res = await getAppointmentsListAction({ date: getClinicToday() });
      if (res.success && res.appointments) {
        setAppointments(res.appointments);
      }
    } catch (err) {
      console.error('[AppointmentsDeskManager] Failed to refresh appointments after booking:', err);
    }
  };

  const todayDateFormatted = (() => {
    try {
      const todayStr = getClinicToday();
      const parts = todayStr.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
    } catch {
      return '';
    }
  })();

  return (
    <div className="space-y-6">
      {/* ── Executive Reception Header ── */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-l from-emerald-50/50 via-white to-slate-50/60 p-5 sm:p-6 shadow-xs">
        {/* Ambient background glows */}
        <div className="absolute -left-10 -top-10 h-36 w-36 rounded-full bg-emerald-500/5 blur-2xl pointer-events-none" />
        <div className="absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-amber-500/5 blur-2xl pointer-events-none" />

        {/* Top Meta Status Strip */}
        <div className="relative flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {/* Live Indicator */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-bold shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
              </span>
              <span>مكتب الاستقبال المباشر</span>
            </div>

            {/* Branch Badge */}
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/80 text-slate-700 text-[11px] font-medium shadow-2xs">
              <Building2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>الفرع: <strong className="font-bold text-slate-900">{defaults.defaultClinicBranch}</strong></span>
            </div>

            {/* Shift / Hours */}
            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/80 text-slate-700 text-[11px] font-medium shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>الدوام: <span className="font-mono text-emerald-800 font-bold">{formatTimeRange12h(defaults.workingHoursStart, defaults.workingHoursEnd, { locale })}</span></span>
              <span className="text-slate-400 font-normal">({defaults.defaultAppointmentDurationMinutes} دقيقة/كشف)</span>
            </div>
          </div>

          {/* Today Arabic Date */}
          {todayDateFormatted && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50/70 border border-amber-200/80 text-amber-900 text-[11px] font-semibold shadow-2xs">
              <CalendarDays className="w-3.5 h-3.5 text-amber-700" />
              <span>{todayDateFormatted}</span>
            </div>
          )}
        </div>

        {/* Title & View Switcher Row */}
        <div className="relative pt-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white flex items-center justify-center shadow-sm shrink-0 ring-4 ring-emerald-50">
              <CalendarCheck2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>{t.reception?.deskTitle ?? 'المواعيد و الحجوزات'}</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                {t.reception?.deskSubtitle ?? 'متابعة حضور ومواعيد اليوم، الفلترة المتقدمة، وحجز المواعيد الفورية لفرع'}{' '}
                <strong className="text-slate-800 font-semibold">{defaults.defaultClinicBranch}</strong>
              </p>
            </div>
          </div>

          {/* View Switcher Tabs & Quick Book Action */}
          <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
            <Button
              type="button"
              onClick={() => setQuickDialogOpen(true)}
              className="flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>حجز موعد سريع</span>
            </Button>

            <div className="flex items-center bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => switchTab('directory')}
                className={cn(
                  'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer',
                  activeTab === 'directory'
                    ? 'bg-white text-emerald-950 shadow-xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <CalendarDays className={cn('w-4 h-4', activeTab === 'directory' ? 'text-emerald-600' : 'text-slate-400')} />
                <span>{t.reception?.tabDirectory ?? 'جدول وقائمة المواعيد'}</span>
                <span className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-colors',
                  activeTab === 'directory' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                )}>
                  {appointments.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('booking')}
                className={cn(
                  'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer',
                  activeTab === 'booking'
                    ? 'bg-white text-emerald-950 shadow-xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <PlusCircle className={cn('w-4 h-4', activeTab === 'booking' ? 'text-emerald-600' : 'text-slate-400')} />
                <span>{t.reception?.tabBooking ?? 'استمارة الحجز الكاملة'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Active View Rendering ── */}
      {activeTab === 'directory' ? (
        <AppointmentsDirectory
          initialAppointments={appointments}
          defaults={defaults}
          onBookNewClick={() => setQuickDialogOpen(true)}
        />
      ) : (
        <div className="max-w-4xl mx-auto">
          <QuickBookingForm
            defaults={defaults}
            practitionerServices={defaults.practitionerServices}
            onSwitchToDirectory={() => switchTab('directory')}
          />
        </div>
      )}

      {/* Quick Appointment Modal */}
      <QuickAppointmentDialog
        open={quickDialogOpen}
        onOpenChange={setQuickDialogOpen}
        defaults={defaults}
        practitionerServices={defaults.practitionerServices}
        onAppointmentBooked={handleAppointmentBooked}
      />
    </div>
  );
}
