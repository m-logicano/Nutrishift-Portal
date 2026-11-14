'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Tv,
  CalendarCheck,
  Coins,
  ShieldCheck,
  Users,
  Calendar,
  CalendarDays,
  History,
  Activity,
  Terminal,
  Shield,
  Briefcase,
  ClipboardCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { SETTINGS_COPY } from '@/copy/settings';

export type SettingsDomainGroupKey = 'facility' | 'staff' | 'security';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

export interface NavSection {
  groupKey: SettingsDomainGroupKey;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  theme: {
    iconBg: string;
    iconBorder: string;
    iconColor: string;
    activeBorder: string;
    activeText: string;
    activeBg: string;
    activeIcon: string;
  };
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    groupKey: 'facility',
    title: SETTINGS_COPY.domainGroups.facility.title,
    subtitle: SETTINGS_COPY.domainGroups.facility.subtitle,
    icon: Building2,
    theme: {
      iconBg: 'bg-purple-50',
      iconBorder: 'border-purple-200',
      iconColor: 'text-purple-700',
      activeBorder: 'border-purple-600',
      activeText: 'text-purple-700',
      activeBg: 'bg-purple-50/70',
      activeIcon: 'text-purple-600',
    },
    items: [
      {
        href: '/admin/settings/general',
        label: SETTINGS_COPY.tabs.general,
        icon: Building2,
      },
      {
        href: '/admin/settings/queue-display',
        label: SETTINGS_COPY.tabs.queueDisplay,
        icon: Tv,
      },
      {
        href: '/admin/settings/booking-policies',
        label: SETTINGS_COPY.tabs.bookingPolicies,
        icon: CalendarCheck,
      },
      {
        href: '/admin/settings/currencies',
        label: SETTINGS_COPY.tabs.currencies,
        icon: Coins,
      },
      {
        href: '/admin/settings/companies',
        label: SETTINGS_COPY.tabs.companies,
        icon: Briefcase,
      },
      {
        href: '/admin/settings/assessments',
        label: SETTINGS_COPY.tabs.assessments,
        icon: ClipboardCheck,
      },
    ],
  },
  {
    groupKey: 'staff',
    title: SETTINGS_COPY.domainGroups.staff.title,
    subtitle: SETTINGS_COPY.domainGroups.staff.subtitle,
    icon: ShieldCheck,
    theme: {
      iconBg: 'bg-indigo-50',
      iconBorder: 'border-indigo-200',
      iconColor: 'text-indigo-700',
      activeBorder: 'border-indigo-600',
      activeText: 'text-indigo-700',
      activeBg: 'bg-indigo-50/70',
      activeIcon: 'text-indigo-600',
    },
    items: [
      {
        href: '/admin/settings/privileges',
        label: SETTINGS_COPY.tabs.privileges,
        icon: ShieldCheck,
      },
      {
        href: '/admin/settings/staff',
        label: SETTINGS_COPY.tabs.staff,
        icon: Users,
      },
      {
        href: '/admin/staff/roster',
        label: 'جدول دوام الطاقم والورديات',
        icon: CalendarDays,
      },
      {
        href: '/admin/settings/holidays',
        label: SETTINGS_COPY.tabs.holidays,
        icon: Calendar,
      },
    ],
  },
  {
    groupKey: 'security',
    title: SETTINGS_COPY.domainGroups.security.title,
    subtitle: SETTINGS_COPY.domainGroups.security.subtitle,
    icon: Shield,
    theme: {
      iconBg: 'bg-rose-50',
      iconBorder: 'border-rose-200',
      iconColor: 'text-rose-700',
      activeBorder: 'border-rose-600',
      activeText: 'text-rose-700',
      activeBg: 'bg-rose-50/70',
      activeIcon: 'text-rose-600',
    },
    items: [
      {
        href: '/admin/settings/audit',
        label: SETTINGS_COPY.tabs.audit,
        icon: History,
      },
      {
        href: '/admin/settings/integrations',
        label: SETTINGS_COPY.tabs.integrations,
        icon: Activity,
      },
      {
        href: '/admin/settings/system',
        label: SETTINGS_COPY.tabs.system,
        icon: Terminal,
      },
    ],
  },
];

export function getActiveSettingsSection(pathname: string): NavSection {
  if (
    pathname.startsWith('/admin/settings/privileges') ||
    pathname.startsWith('/admin/settings/staff') ||
    pathname.startsWith('/admin/settings/holidays') ||
    pathname.startsWith('/admin/staff')
  ) {
    return NAV_SECTIONS[1];
  }
  if (
    pathname.startsWith('/admin/settings/audit') ||
    pathname.startsWith('/admin/settings/integrations') ||
    pathname.startsWith('/admin/settings/system')
  ) {
    return NAV_SECTIONS[2];
  }
  return NAV_SECTIONS[0];
}

export function SettingsNavTabs() {
  const pathname = usePathname();
  const activeSection = getActiveSettingsSection(pathname);
  const GroupIcon = activeSection.icon;

  return (
    <div className="space-y-4">
      {/* Dynamic Group-Aware Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'w-11 h-11 rounded-2xl border flex items-center justify-center shadow-2xs shrink-0',
              activeSection.theme.iconBg,
              activeSection.theme.iconBorder,
              activeSection.theme.iconColor
            )}
          >
            <GroupIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {activeSection.title}
              </h1>
              <Badge variant="outline" className="text-[11px] text-slate-500 font-normal">
                {SETTINGS_COPY.generalSettingsTitle}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeSection.subtitle}
            </p>
          </div>
        </div>

        {/* Quick Group Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl border border-slate-200/80 self-start md:self-center shrink-0">
          {NAV_SECTIONS.map((section) => {
            const isGroupActive = section.groupKey === activeSection.groupKey;
            const SectionIcon = section.icon;
            const primaryHref = section.items[0].href;

            return (
              <Link
                key={section.groupKey}
                href={primaryHref}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition',
                  isGroupActive
                    ? cn('bg-white shadow-2xs font-bold', section.theme.activeText)
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                )}
              >
                <SectionIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{section.title}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Tabs for ONLY the active group */}
      <div className="flex items-center gap-1 border-b border-slate-200/90 overflow-x-auto no-scrollbar pt-2">
        {activeSection.items.map((item) => {
          const isActive =
            item.href === '/admin/settings/general'
              ? pathname === '/admin/settings' || pathname === '/admin/settings/general'
              : pathname.startsWith(item.href);
          const IconComponent = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap',
                isActive
                  ? cn(
                      activeSection.theme.activeBorder,
                      activeSection.theme.activeText,
                      activeSection.theme.activeBg,
                      'font-bold shadow-2xs'
                    )
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              )}
            >
              <IconComponent
                className={cn(
                  'w-3.5 h-3.5',
                  isActive ? activeSection.theme.activeIcon : 'text-slate-400'
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
