'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  CalendarDays,
  PlusCircle,
  CalendarPlus,
  CalendarCheck2,
  CalendarRange,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { AppointmentsDirectory, type DirectoryStatusFilter } from './AppointmentsDirectory';
import { AppointmentsCalendarView } from './AppointmentsCalendarView';
import { QuickAppointmentDialog } from './QuickAppointmentDialog';
import { PublicBookingShareCard } from './PublicBookingShareCard';
import type { AppointmentLifecyclePermissions } from './appointments/AppointmentLifecycleMenu';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { isArabicLocale } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getAppointmentsListAction } from '@/actions/admin';
import { getClinicToday } from '@/lib/timezone';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { BookingSuccessData } from './BookingSuccessView';

interface Props {
  defaults: ClinicDefaults;
  initialAppointments: TodayAppointmentItem[];
  lifecyclePermissions?: AppointmentLifecyclePermissions;
}

const VALID_STATUS_FILTERS: readonly DirectoryStatusFilter[] = [
  'all',
  'Scheduled',
  'Checked In',
  'Closed',
  'Cancelled',
  'No-Show',
  'Rescheduled',
];

function parseStatusParam(raw: string | null): DirectoryStatusFilter {
  if (raw && (VALID_STATUS_FILTERS as readonly string[]).includes(raw)) {
    return raw as DirectoryStatusFilter;
  }
  return 'all';
}

export function AppointmentsDeskManager({
  defaults,
  initialAppointments,
  lifecyclePermissions,
}: Props) {
  const { t, locale } = useSafeLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Active view tab: 'directory' | 'calendar' (derived directly from URL)
  const currentTabParam = searchParams.get('tab');
  const activeTab: 'directory' | 'calendar' =
    currentTabParam === 'calendar' ? 'calendar' : 'directory';
  const initialStatusFilter = parseStatusParam(searchParams.get('status'));

  // Quick Appointment Modal state (accessible anywhere in the desk)
  const [quickDialogOpen, setQuickDialogOpen] = useState(false);
  const [quickDialogDate, setQuickDialogDate] = useState<string | undefined>();
  const [quickDialogDoctorId, setQuickDialogDoctorId] = useState<string | undefined>();
  const [directoryTargetDate, setDirectoryTargetDate] = useState<string | undefined>();
  const [appointments, setAppointments] = useState<TodayAppointmentItem[]>(initialAppointments);
  const [publicBookingOpen, setPublicBookingOpen] = useState(false);
  const isAr = isArabicLocale(locale);
  const copy = isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en;

  const switchTab = (tab: 'directory' | 'calendar') => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleStatusFilterChange = (status: DirectoryStatusFilter) => {
    const params = new URLSearchParams(searchParams.toString());
    if (status === 'all') {
      params.delete('status');
    } else {
      params.set('status', status);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const handleSwitchToDirectory = (targetDate: string) => {
    setDirectoryTargetDate(targetDate);
    switchTab('directory');
  };

  const handleAppointmentBooked = async (booking?: BookingSuccessData) => {
    // Refresh today's or booked date's appointments so directory updates immediately
    const targetDate = booking?.appointmentDate || getClinicToday();
    try {
      const res = await getAppointmentsListAction({ date: targetDate });
      if (res.success && res.appointments) {
        setAppointments(res.appointments);
      }
      if (booking?.appointmentDate) {
        setDirectoryTargetDate(booking.appointmentDate);
      }
    } catch (err) {
      console.error('[AppointmentsDeskManager] Failed to refresh appointments after booking:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Executive Reception Header ── */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-l from-emerald-50/50 via-white to-slate-50/60 p-5 sm:p-6 shadow-xs">
        {/* Ambient background glows */}
        <div className="absolute -left-10 -top-10 h-36 w-36 rounded-full bg-emerald-500/5 blur-2xl pointer-events-none" />
        <div className="absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-amber-500/5 blur-2xl pointer-events-none" />

        {/* Title & View Switcher Row */}
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white flex items-center justify-center shadow-sm shrink-0 ring-4 ring-emerald-50">
              <CalendarCheck2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>{t.reception.deskTitle}</span>
              </h1>
              <button
                type="button"
                onClick={() => setPublicBookingOpen((prev) => !prev)}
                aria-expanded={publicBookingOpen}
                className={cn(
                  'mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all duration-200 cursor-pointer border shadow-2xs',
                  publicBookingOpen
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-amber-50/90 text-amber-900 border-amber-200/90 hover:bg-amber-100/90 hover:border-amber-300'
                )}
              >
                <Globe className={cn('w-3 h-3', publicBookingOpen ? 'text-white' : 'text-amber-600')} />
                <span>{copy.publicBookingShare.triggerBtn}</span>
                <ChevronDown
                  className={cn(
                    'w-3 h-3 transition-transform duration-200',
                    publicBookingOpen && 'rotate-180'
                  )}
                />
              </button>
            </div>
          </div>

          {/* View Switcher Tabs & Booking Actions */}
          <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
            <Button
              asChild
              variant="gold"
              className="flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-extrabold text-white shadow-md shadow-amber-500/30 ring-2 ring-amber-400/50 hover:shadow-lg hover:shadow-amber-500/40 hover:ring-amber-400/80 transition-all cursor-pointer"
            >
              <Link
                href={APPOINTMENTS_CONFIG.routes.adminNewBooking}
                target="_blank"
                rel="noopener noreferrer"
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                <span>{copy.desk.regularAppointmentBtn}</span>
              </Link>
            </Button>

            <Button
              type="button"
              onClick={() => setQuickDialogOpen(true)}
              className="flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>{t.reception.quickAppointmentBtn}</span>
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
                <span>{t.reception.tabDirectory}</span>
                <span className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-colors',
                  activeTab === 'directory' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                )}>
                  {appointments.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('calendar')}
                className={cn(
                  'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer',
                  activeTab === 'calendar'
                    ? 'bg-white text-emerald-950 shadow-xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <CalendarRange className={cn('w-4 h-4', activeTab === 'calendar' ? 'text-emerald-600' : 'text-slate-400')} />
                <span>{t.reception.tabCalendar}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Public Patient Self-Booking Accordion ── */}
      {publicBookingOpen && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-200">
          <PublicBookingShareCard onClose={() => setPublicBookingOpen(false)} />
        </div>
      )}

      {/* ── Active View Rendering ── */}
      {activeTab === 'directory' ? (
        <AppointmentsDirectory
          initialAppointments={appointments}
          defaults={defaults}
          initialDate={directoryTargetDate}
          initialStatusFilter={initialStatusFilter}
          onStatusFilterChange={handleStatusFilterChange}
          lifecyclePermissions={lifecyclePermissions}
          onBookNewClick={() => setQuickDialogOpen(true)}
        />
      ) : (
        <AppointmentsCalendarView
          defaults={defaults}
          locale={isAr ? 'ar' : 'en'}
          onSwitchToDirectory={handleSwitchToDirectory}
          onBookNewClick={(date, doctorId) => {
            setQuickDialogDate(date);
            setQuickDialogDoctorId(doctorId);
            setQuickDialogOpen(true);
          }}
          onStartVisit={async () => {
            // Refresh directory and switch to directory or handle visit
            try {
              const res = await getAppointmentsListAction({ date: getClinicToday() });
              if (res.success && res.appointments) {
                setAppointments(res.appointments);
              }
              switchTab('directory');
            } catch (err) {
              console.error('Error refreshing after start visit:', err);
            }
          }}
        />
      )}

      {/* Quick Appointment Modal */}
      <QuickAppointmentDialog
        open={quickDialogOpen}
        onOpenChange={(open) => {
          setQuickDialogOpen(open);
          if (!open) {
            setQuickDialogDate(undefined);
            setQuickDialogDoctorId(undefined);
          }
        }}
        defaults={defaults}
        practitionerServices={defaults.practitionerServices}
        initialDate={quickDialogDate}
        initialPractitionerId={quickDialogDoctorId}
        onAppointmentBooked={handleAppointmentBooked}
      />
    </div>
  );
}
