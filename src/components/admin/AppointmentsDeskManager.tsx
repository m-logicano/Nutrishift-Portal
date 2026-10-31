'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { CalendarDays, PlusCircle, Sparkles, Building2 } from 'lucide-react';
import { AppointmentsDirectory } from './AppointmentsDirectory';
import { QuickBookingForm } from './QuickBookingForm';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { cn } from '@/lib/utils';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

interface Props {
  defaults: ClinicDefaults;
  initialAppointments: TodayAppointmentItem[];
}

export function AppointmentsDeskManager({ defaults, initialAppointments }: Props) {
  const { t } = useSafeLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Active view tab: 'directory' or 'booking'
  const currentTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'directory' | 'booking'>(
    currentTabParam === 'booking' ? 'booking' : 'directory'
  );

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

  return (
    <div className="space-y-6">
      {/* ── Top Header & Tab Navigation ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200/90">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{t.reception?.deskTitle ?? 'مكتب الاستقبال وإدارة الحجوزات'}</span>
          </h1>
          <p className="text-xs lg:text-sm text-slate-500 mt-1.5 leading-relaxed">
            {t.reception?.deskSubtitle ?? 'متابعة حضور ومواعيد اليوم، الفلترة والبحث المتقدم، وحجز المواعيد الفورية لفرع'}{' '}
            <strong className="text-slate-800 font-semibold">{defaults.defaultClinicBranch}</strong>
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 shadow-2xs self-start md:self-auto">
          <button
            type="button"
            onClick={() => switchTab('directory')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              activeTab === 'directory'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <CalendarDays className={cn('w-4 h-4', activeTab === 'directory' ? 'text-emerald-600' : 'text-slate-400')} />
            <span>{t.reception?.tabDirectory ?? 'جدول وقائمة المواعيد'}</span>
            <span className={cn(
              'px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold',
              activeTab === 'directory' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
            )}>
              {initialAppointments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('booking')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              activeTab === 'booking'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <PlusCircle className={cn('w-4 h-4', activeTab === 'booking' ? 'text-emerald-600' : 'text-slate-400')} />
            <span>{t.reception?.tabBooking ?? 'حجز موعد جديد'}</span>
          </button>
        </div>
      </div>

      {/* ── Active View Rendering ── */}
      {activeTab === 'directory' ? (
        <AppointmentsDirectory
          initialAppointments={initialAppointments}
          defaults={defaults}
          onBookNewClick={() => switchTab('booking')}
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
    </div>
  );
}
