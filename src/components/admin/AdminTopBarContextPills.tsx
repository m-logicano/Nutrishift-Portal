'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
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
  ChevronDown,
  Check,
  Loader2,
} from 'lucide-react';
import { formatTimeRange12h } from '@/lib/formatters/time';
import { getClinicToday } from '@/lib/timezone';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { DICTIONARIES, type PortalTranslations } from '@/lib/i18n/dictionaries';
import { setActiveBranchAction } from '@/actions/branches';

export interface BranchPillItem {
  id: string;
  nameAr: string;
  nameEn?: string;
  code?: string;
  isPrimary?: boolean;
}

export interface AdminTopBarStartPillsProps {
  branchName?: string;
  branches?: BranchPillItem[];
}

export interface AdminTopBarEndPillsProps {
  workingHoursStart?: string;
  workingHoursEnd?: string;
  appointmentDurationMinutes?: number;
}

export interface AdminTopBarContextPillsProps extends AdminTopBarStartPillsProps, AdminTopBarEndPillsProps {}

export function resolveAdminRouteMeta(pathname: string, t?: PortalTranslations) {
  const trans = t || DICTIONARIES.sa;
  if (pathname.startsWith('/admin/appointments')) {
    return {
      title: trans.adminShell.routes.appointments,
      icon: CalendarCheck2,
      live: true,
      color: 'emerald',
    };
  }
  if (pathname.startsWith('/admin/queue')) {
    return {
      title: trans.adminShell.routes.queue,
      icon: BellRing,
      live: true,
      color: 'amber',
    };
  }
  if (pathname.startsWith('/admin/patients')) {
    return {
      title: trans.adminShell.routes.patients,
      icon: Users,
      live: false,
      color: 'teal',
    };
  }
  if (pathname.startsWith('/admin/financial')) {
    return {
      title: trans.adminShell.routes.financial,
      icon: Wallet,
      live: false,
      color: 'emerald',
    };
  }
  if (pathname.startsWith('/admin/notifications')) {
    return {
      title: trans.adminShell.routes.notifications,
      icon: Bell,
      live: false,
      color: 'amber',
    };
  }
  if (pathname.startsWith('/admin/communications')) {
    return {
      title: trans.adminShell.routes.communications,
      icon: MessagesSquare,
      live: false,
      color: 'sky',
    };
  }
  if (pathname.startsWith('/admin/catalog')) {
    return {
      title: trans.adminShell.routes.catalog,
      icon: Package2,
      live: false,
      color: 'indigo',
    };
  }
  if (pathname.startsWith('/admin/documents')) {
    return {
      title: trans.adminShell.routes.documents,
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
      title: trans.adminShell.routes.staff,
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
      title: trans.adminShell.routes.security,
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
      title: trans.adminShell.routes.settings,
      icon: Building2,
      live: false,
      color: 'purple',
    };
  }
  if (pathname.startsWith('/admin/ops')) {
    return {
      title: trans.adminShell.routes.ops,
      icon: Sliders,
      live: true,
      color: 'emerald',
    };
  }
  return {
    title: trans.adminShell.routes.dashboard,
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
  branches = [],
}: AdminTopBarStartPillsProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useSafeLocale();
  const routeMeta = resolveAdminRouteMeta(pathname || '', t);

  const [currentBranchName, setCurrentBranchName] = useState(branchName);
  const [prevBranchProp, setPrevBranchProp] = useState(branchName);
  const [isPending, startTransition] = useTransition();

  if (prevBranchProp !== branchName) {
    setPrevBranchProp(branchName);
    setCurrentBranchName(branchName);
  }

  const handleSelectBranch = (branch: BranchPillItem) => {
    setCurrentBranchName(branch.nameAr);
    startTransition(async () => {
      await setActiveBranchAction(branch.id);
      router.refresh();
    });
  };

  const hasMultipleBranches = branches && branches.length > 1;

  return (
    <div className="flex items-center gap-2">
      {/* 1. Branch Badge / Interactive Dropdown: Aligned FIRST at Start */}
      {hasMultipleBranches ? (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-700 text-xs font-medium shadow-2xs shrink-0 hover:bg-slate-50 transition-colors cursor-pointer group"
            >
              <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {t.adminShell.topBar.branchPrefix}{' '}
                <strong className="font-bold text-slate-900">{currentBranchName}</strong>
              </span>
              {isPending ? (
                <Loader2 className="w-3 h-3 text-slate-400 animate-spin shrink-0" />
              ) : (
                <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-600 shrink-0 transition-transform" />
              )}
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              sideOffset={6}
              className="z-50 min-w-56 rounded-2xl bg-white p-1.5 text-slate-950 shadow-xl border border-slate-200 animate-in fade-in-80 zoom-in-95"
            >
              <div className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400">
                التبديل بين الفروع والمقرات:
              </div>
              {branches.map((b) => {
                const isSelected = b.nameAr === currentBranchName;
                return (
                  <DropdownMenu.Item
                    key={b.id}
                    onSelect={() => handleSelectBranch(b)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-xl font-medium cursor-pointer outline-hidden transition-colors ${
                      isSelected
                        ? 'bg-purple-50 text-purple-900 font-bold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{b.nameAr}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />}
                  </DropdownMenu.Item>
                );
              })}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ) : (
        branchName && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-700 text-xs font-medium shadow-2xs shrink-0">
            <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {t.adminShell.topBar.branchPrefix}{' '}
              <strong className="font-bold text-slate-900">{branchName}</strong>
            </span>
          </div>
        )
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
 * 2. Today Date
 */
export function AdminTopBarEndPills({
  workingHoursStart = '09:00',
  workingHoursEnd = '21:00',
  appointmentDurationMinutes = 30,
}: AdminTopBarEndPillsProps) {
  const { locale, t } = useSafeLocale();
  const isEn = locale === 'en';

  const todayFormatted = useMemo(() => {
    try {
      const todayStr = getClinicToday();
      const parts = todayStr.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
      const intlLocale = isEn ? 'en-US' : 'ar-EG-u-nu-latn';
      return new Intl.DateTimeFormat(intlLocale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
    } catch {
      return '';
    }
  }, [isEn]);

  const formattedHours = useMemo(() => {
    try {
      return formatTimeRange12h(workingHoursStart, workingHoursEnd, { locale: isEn ? 'en' : 'ar' });
    } catch {
      return `${workingHoursStart} - ${workingHoursEnd}`;
    }
  }, [workingHoursStart, workingHoursEnd, isEn]);

  return (
    <div className="flex items-center gap-2">
      {/* 1. Shift / Operating Hours: Aligned End */}
      {formattedHours && (
        <div className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-700 text-xs font-medium shadow-2xs shrink-0">
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            {t.adminShell.topBar.shiftHoursPrefix}{' '}
            <span className="font-mono text-emerald-800 font-bold">{formattedHours}</span>
          </span>
          {appointmentDurationMinutes ? (
            <span className="text-slate-400 font-normal">
              ({appointmentDurationMinutes} {t.adminShell.topBar.minutesShort}/{t.adminShell.topBar.visitShort})
            </span>
          ) : null}
        </div>
      )}

      {/* 2. Today Date: Aligned End */}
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
