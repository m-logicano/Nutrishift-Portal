'use client';

import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Clock,
  CalendarDays,
  CalendarCheck2,
  Users,
  BellRing,
  Wallet,
  MessagesSquare,
  LayoutDashboard,
  FileText,
  Package2,
  Bell,
  Sliders,
  ShieldCheck,
  Shield,
} from 'lucide-react';
import { formatTimeRange12h } from '@/lib/formatters/time';
import { getClinicToday } from '@/lib/timezone';

export interface AdminTopBarStartPillsProps {
  branchName?: string;
}

export interface AdminTopBarEndPillsProps {
  workingHoursStart?: string;
  workingHoursEnd?: string;
  appointmentDurationMinutes?: number;
}

export interface AdminTopBarContextPillsProps extends AdminTopBarStartPillsProps, AdminTopBarEndPillsProps {}

export function resolveAdminRouteMeta(pathname: string) {
  if (pathname.startsWith('/admin/appointments')) {
    return {
      title: 'مكتب الاستقبال المباشر',
      icon: CalendarCheck2,
      live: true,
      color: 'emerald',
    };
  }
  if (pathname.startsWith('/admin/queue')) {
    return {
      title: 'شاشة انتظار المرضى',
      icon: BellRing,
      live: true,
      color: 'amber',
    };
  }
  if (pathname.startsWith('/admin/patients')) {
    return {
      title: 'سجل المرضى والمشتركين',
      icon: Users,
      live: false,
      color: 'teal',
    };
  }
  if (pathname.startsWith('/admin/financial')) {
    return {
      title: 'مركز الإيرادات والخزينة',
      icon: Wallet,
      live: false,
      color: 'emerald',
    };
  }
  if (pathname.startsWith('/admin/notifications')) {
    return {
      title: 'الاشعارات و التنبيهات',
      icon: Bell,
      live: false,
      color: 'amber',
    };
  }
  if (pathname.startsWith('/admin/communications')) {
    return {
      title: 'مركز التواصل والمراسلات',
      icon: MessagesSquare,
      live: false,
      color: 'sky',
    };
  }
  if (pathname.startsWith('/admin/catalog')) {
    return {
      title: 'كتالوج الخدمات والباقات',
      icon: Package2,
      live: false,
      color: 'indigo',
    };
  }
  if (pathname.startsWith('/admin/documents')) {
    return {
      title: 'خزينة الخطط والمستندات',
      icon: FileText,
      live: false,
      color: 'emerald',
    };
  }
  if (
    pathname.startsWith('/admin/settings/privileges') ||
    pathname.startsWith('/admin/settings/staff') ||
    pathname.startsWith('/admin/settings/holidays') ||
    pathname.startsWith('/admin/staff')
  ) {
    return {
      title: 'إدارة الطاقم والصلاحيات',
      icon: ShieldCheck,
      live: false,
      color: 'indigo',
    };
  }
  if (
    pathname.startsWith('/admin/settings/audit') ||
    pathname.startsWith('/admin/settings/integrations') ||
    pathname.startsWith('/admin/settings/system')
  ) {
    return {
      title: 'الأمان والتكاملات والنظام',
      icon: Shield,
      live: false,
      color: 'rose',
    };
  }
  if (
    pathname.startsWith('/admin/settings/general') ||
    pathname.startsWith('/admin/settings/queue-display') ||
    pathname.startsWith('/admin/settings/booking-policies') ||
    pathname.startsWith('/admin/settings/currencies') ||
    pathname.startsWith('/admin/settings')
  ) {
    return {
      title: 'إعدادات المنشأة والتشغيل',
      icon: Building2,
      live: false,
      color: 'purple',
    };
  }
  if (pathname.startsWith('/admin/ops')) {
    return {
      title: 'حالة العمليات والخوادم',
      icon: Sliders,
      live: true,
      color: 'emerald',
    };
  }
  return {
    title: 'لوحة التحكم والمؤشرات',
    icon: LayoutDashboard,
    live: false,
    color: 'emerald',
  };
}

/**
 * Start Pills:
 * 1. Branch Badge (FIRST at Start)
 * 2. Active Module / Desk Badge (SECOND at Start, e.g. مكتب الاستقبال المباشر)
 */
export function AdminTopBarStartPills({
  branchName = 'NutriShift Main Clinic',
}: AdminTopBarStartPillsProps) {
  const pathname = usePathname();
  const routeMeta = resolveAdminRouteMeta(pathname || '');

  return (
    <div className="flex items-center gap-2">
      {/* 1. Branch Badge: Aligned FIRST at Start */}
      {branchName && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-700 text-xs font-medium shadow-2xs shrink-0">
          <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>
            الفرع: <strong className="font-bold text-slate-900">{branchName}</strong>
          </span>
        </div>
      )}

      {/* 2. Dynamic Active Module Badge: Aligned SECOND at Start */}
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs shrink-0">
        {routeMeta.live ? (
          <span className="relative flex h-2 w-2">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                routeMeta.color === 'amber' ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                routeMeta.color === 'amber' ? 'bg-amber-600' : 'bg-emerald-500'
              }`}
            />
          </span>
        ) : (
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
        )}
        <span className="text-xs font-bold text-slate-800">{routeMeta.title}</span>
      </div>
    </div>
  );
}

/**
 * End Pills:
 * 1. Shift / Operating Hours
 * 2. Today Arabic Date
 */
export function AdminTopBarEndPills({
  workingHoursStart = '09:00',
  workingHoursEnd = '21:00',
  appointmentDurationMinutes = 30,
}: AdminTopBarEndPillsProps) {
  const todayFormatted = useMemo(() => {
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
  }, []);

  const formattedHours = useMemo(() => {
    try {
      return formatTimeRange12h(workingHoursStart, workingHoursEnd, { locale: 'ar' });
    } catch {
      return `${workingHoursStart} - ${workingHoursEnd}`;
    }
  }, [workingHoursStart, workingHoursEnd]);

  return (
    <div className="flex items-center gap-2">
      {/* 1. Shift / Operating Hours: Aligned End */}
      {formattedHours && (
        <div className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-700 text-xs font-medium shadow-2xs shrink-0">
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            الدوام: <span className="font-mono text-emerald-800 font-bold">{formattedHours}</span>
          </span>
          {appointmentDurationMinutes ? (
            <span className="text-slate-400 font-normal">({appointmentDurationMinutes} دقيقة/كشف)</span>
          ) : null}
        </div>
      )}

      {/* 2. Today Arabic Date: Aligned End */}
      {todayFormatted && (
        <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-900 text-xs font-semibold shadow-2xs shrink-0">
          <CalendarDays className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>{todayFormatted}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Composite wrapper for full top bar pills
 */
export function AdminTopBarContextPills(props: AdminTopBarContextPillsProps) {
  return (
    <div className="flex items-center gap-3 justify-between w-full">
      <AdminTopBarStartPills branchName={props.branchName} />
      <AdminTopBarEndPills
        workingHoursStart={props.workingHoursStart}
        workingHoursEnd={props.workingHoursEnd}
        appointmentDurationMinutes={props.appointmentDurationMinutes}
      />
    </div>
  );
}
