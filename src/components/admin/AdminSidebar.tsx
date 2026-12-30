'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  FileText,
  Sliders,
  Activity,
  LogOut,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  BellRing,
  Receipt,
  Package2,
  MessagesSquare,
  Bell,
  CreditCard,
  RotateCcw,
  Lock,
  Shield,
  ShieldCheck,
  Building2,
  UserCheck,
  Stethoscope,
  GitFork,
  ArrowUpRight,
  Inbox,
  TrendingUp,
  Video,
  FlaskConical,
  Sparkles,
  Percent,
  Library,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { getInvestigationsCopy } from '@/copy/investigations';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { canAccessAdminSettings, resolveAdminRoleLabel } from '@/lib/auth/role-label';

export interface AdminSidebarProps {
  staffRole?: string;
  staffName?: string;
  staffEmail?: string;
}

interface NavSubItem {
  href: string;
  label: string;
}

interface NavItem {
  id?: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badge?: string;
  adminOnly?: boolean;
  subItems?: NavSubItem[];
}

interface NavGroup {
  id: string;
  title: string;
  accentColor: string;
  items: NavItem[];
}

const SIDEBAR_STORAGE_KEY = 'nutrishift_admin_sidebar_collapsed';

const subscribeSidebar = (callback: () => void) => {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('sidebar-collapse-toggle', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('sidebar-collapse-toggle', callback);
  };
};

const getSidebarSnapshot = () => {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

const getSidebarServerSnapshot = () => false;

export function AdminSidebar({
  staffRole = 'admin',
  staffName,
  staffEmail,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const isCollapsed = useSyncExternalStore(subscribeSidebar, getSidebarSnapshot, getSidebarServerSnapshot);
  const { locale, t } = useSafeLocale();
  const isEn = locale === 'en';

  const toggleCollapse = () => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!isCollapsed));
      window.dispatchEvent(new Event('sidebar-collapse-toggle'));
    } catch {
      // Ignore localStorage error
    }
  };

  const roleLabel = resolveAdminRoleLabel(staffRole, t.adminShell.roles);

  const navGroups: NavGroup[] = [
    {
      id: 'daily-ops',
      title: t.adminShell.groups.dailyOps,
      accentColor: 'bg-emerald-500',
      items: [
        {
          href: '/admin/dashboard',
          label: t.adminShell.nav.dashboard,
          icon: LayoutDashboard,
          color: 'text-emerald-600',
        },
        {
          href: '/admin/appointments',
          label: t.adminShell.nav.appointments,
          icon: CalendarDays,
          color: 'text-teal-600',
        },
        {
          href: '/admin/queue',
          label: t.adminShell.nav.queue,
          icon: BellRing,
          color: 'text-amber-600',
          badge: t.adminShell.badges.live,
        },
        {
          href: '/admin/patients',
          label: t.adminShell.nav.patients,
          icon: Users,
          color: 'text-emerald-700',
        },
      ],
    },
    {
      id: 'case-followups',
      title: t.adminShell.groups.caseFollowups,
      accentColor: 'bg-sky-500',
      items: [
        {
          id: 'online-care-hub',
          href: '/admin/online-care',
          label: t.adminShell.nav.onlineCare,
          icon: Video,
          color: 'text-sky-600',
          badge: t.adminShell.badges.remote,
          subItems: [
            { href: '/admin/online-care/sessions', label: t.adminShell.nav.onlineCareSessions },
            { href: '/admin/online-care/assessments', label: t.adminShell.nav.onlineCareAssessments },
            { href: '/admin/online-care/plans', label: t.adminShell.nav.onlineCarePlans },
          ],
        },
        {
          id: 'clinic-care-hub',
          href: '/admin/clinic-care',
          label: t.adminShell.nav.clinicCare,
          icon: Stethoscope,
          color: 'text-teal-600',
          subItems: [
            { href: '/admin/clinic-care/sessions', label: t.adminShell.nav.clinicCareSessions },
            { href: '/admin/clinic-care/assessments', label: t.adminShell.nav.clinicCareAssessments },
            { href: '/admin/clinic-care/plans', label: t.adminShell.nav.clinicCarePlans },
          ],
        },
        {
          id: 'vitals-hub',
          href: '/admin/vitals',
          label: t.adminShell.nav.vitalsHub,
          icon: Activity,
          color: 'text-rose-600',
        },
        {
          id: 'investigations-hub',
          href: '/admin/investigations',
          label: getInvestigationsCopy(isEn ? 'en' : 'ar').nav.sidebarLabel,
          icon: FlaskConical,
          color: 'text-[#1C3B2B]',
          subItems: [
            {
              href: '/admin/investigations',
              label: getInvestigationsCopy(isEn ? 'en' : 'ar').nav.queueTitle,
            },
            {
              href: '/admin/investigations/catalog',
              label: getInvestigationsCopy(isEn ? 'en' : 'ar').nav.catalogTitle,
            },
          ],
        },
      ],
    },
    {
      id: 'communications-hub',
      title: t.adminShell.groups.communications,
      accentColor: 'bg-blue-500',
      items: [
        {
          id: 'notifications-hub',
          href: '/admin/notifications',
          label: t.adminShell.nav.notifications,
          icon: Bell,
          color: 'text-amber-600',
          subItems: [
            { href: '/admin/notifications', label: t.adminShell.nav.notificationsInbox },
            { href: '/admin/notifications/broadcast', label: t.adminShell.nav.notificationsBroadcast },
            { href: '/admin/notifications/sent', label: t.adminShell.nav.notificationsSent },
            { href: '/admin/notifications/preferences', label: t.adminShell.nav.notificationsPreferences },
          ],
        },
        {
          href: '/admin/communications',
          label: t.adminShell.nav.communications,
          icon: MessagesSquare,
          color: 'text-blue-600',
          subItems: [
            { href: '/admin/communications/chat', label: t.adminShell.nav.commsChat },
            { href: '/admin/communications/templates', label: isEn ? 'Message Templates' : 'قوالب الرسائل' },
            { href: '/admin/communications/campaigns', label: t.adminShell.nav.commsCampaigns },
            { href: '/admin/communications/logs', label: t.adminShell.nav.commsLogs },
            { href: '/admin/communications/providers', label: t.adminShell.nav.commsProviders },
          ],
        },
        {
          id: 'workflows-center',
          href: '/admin/workflows',
          label: t.adminShell.nav.workflows,
          icon: GitFork,
          color: 'text-purple-600',
        },
      ],
    },
    {
      id: 'referrals-center',
      title: t.adminShell.groups.referrals,
      accentColor: 'bg-indigo-500',
      items: [
        {
          href: '/admin/referrals/outbound',
          label: t.adminShell.nav.referralsOutbound,
          icon: ArrowUpRight,
          color: 'text-indigo-600',
          badge: t.adminShell.badges.newBadge,
        },
        {
          href: '/admin/referrals/inbound',
          label: t.adminShell.nav.referralsInbound,
          icon: Inbox,
          color: 'text-blue-600',
        },
        {
          href: '/admin/referrals/directory',
          label: t.adminShell.nav.referralsDirectory,
          icon: Building2,
          color: 'text-teal-600',
        },
        {
          href: '/admin/referrals/analytics',
          label: t.adminShell.nav.referralsAnalytics,
          icon: TrendingUp,
          color: 'text-purple-600',
        },
      ],
    },
    {
      id: 'financial-hub',
      title: t.adminShell.groups.financial,
      accentColor: 'bg-emerald-600',
      items: [
        {
          href: '/admin/subscriptions',
          label: t.adminShell.nav.subscriptions,
          icon: ShieldCheck,
          color: 'text-teal-600',
          subItems: [
            { href: '/admin/subscriptions/pending', label: t.adminShell.nav.subscriptionsPending },
            { href: '/admin/subscriptions/active', label: t.adminShell.nav.subscriptionsActive },
          ],
        },
        {
          href: '/admin/financial/invoices',
          label: t.adminShell.nav.invoices,
          icon: Receipt,
          color: 'text-purple-600',
        },
        {
          href: '/admin/financial/payments',
          label: t.adminShell.nav.payments,
          icon: CreditCard,
          color: 'text-emerald-600',
        },
        {
          href: '/admin/financial/refunds',
          label: t.adminShell.nav.refunds,
          icon: RotateCcw,
          color: 'text-rose-600',
        },
        {
          href: '/admin/financial/closeout',
          label: t.adminShell.nav.closeout,
          icon: Lock,
          color: 'text-amber-600',
        },
        {
          href: '/admin/financial/insurance',
          label: t.adminShell.nav.insurance,
          icon: Shield,
          color: 'text-blue-600',
        },
        {
          href: '/admin/financial/accruals',
          label: t.adminShell.nav.accruals,
          icon: UserCheck,
          color: 'text-purple-600',
        },
      ],
    },
    {
      id: 'catalog-hub',
      title: t.adminShell.groups.catalog,
      accentColor: 'bg-purple-500',
      items: [
        {
          href: '/admin/catalog/services',
          label: t.adminShell.nav.catalogServices,
          icon: Stethoscope,
          color: 'text-teal-600',
        },
        {
          href: '/admin/catalog/packages',
          label: t.adminShell.nav.catalogPackages,
          icon: Package2,
          color: 'text-purple-600',
        },
        {
          href: '/admin/catalog/practitioners',
          label: t.adminShell.nav.catalogPractitioners,
          icon: Sliders,
          color: 'text-indigo-600',
        },
        {
          href: '/admin/catalog/discounts',
          label: t.adminShell.nav.catalogDiscounts,
          icon: Percent,
          color: 'text-[#C59B48]',
        },
        {
          href: '/admin/resources',
          label: isEn ? 'Resources & Assets' : 'مكتبة الموارد والأصول',
          icon: Library,
          color: 'text-[#1C3B2B]',
        },
      ],
    },
    {
      id: 'clinical-vault',
      title: t.adminShell.groups.clinicalVault,
      accentColor: 'bg-amber-500',
      items: [
        {
          href: '/admin/documents',
          label: t.adminShell.nav.clinicalDocuments,
          icon: FileText,
          color: 'text-amber-600',
        },
      ],
    },
    {
      id: 'system-config',
      title: t.adminShell.groups.systemConfig,
      accentColor: 'bg-purple-500',
      items: [
        ...(canAccessAdminSettings(staffRole)
          ? [
              {
                id: 'settings-facility',
                href: '/admin/settings/general',
                label: t.adminShell.nav.settingsFacility,
                icon: Building2,
                color: 'text-purple-600',
                adminOnly: true,
                badge: t.adminShell.badges.adminBadge,
                subItems: [
                  { href: '/admin/settings/general', label: t.adminShell.nav.settingsGeneral },
                  { href: '/admin/settings/branches', label: t.adminShell.nav.settingsBranches },
                  { href: '/admin/settings/queue-display', label: t.adminShell.nav.settingsQueueDisplay },
                  { href: '/admin/settings/booking-policies', label: t.adminShell.nav.settingsBookingPolicies },
                  { href: '/admin/settings/currencies', label: t.adminShell.nav.settingsCurrencies },
                ],
              },
              {
                id: 'settings-staff',
                href: staffRole === 'admin' ? '/admin/settings/privileges' : '/admin/settings/staff',
                label: t.adminShell.nav.settingsStaff,
                icon: ShieldCheck,
                color: 'text-indigo-600',
                adminOnly: true,
                subItems: [
                  ...(staffRole === 'admin'
                    ? [{ href: '/admin/settings/privileges', label: t.adminShell.nav.settingsPrivileges }]
                    : []),
                  { href: '/admin/settings/staff', label: t.adminShell.nav.settingsStaffAccounts },
                  { href: '/admin/settings/portal-users', label: t.adminShell.nav.settingsPortalUsers },
                  { href: '/admin/staff/roster', label: t.adminShell.nav.settingsStaffRoster },
                  { href: '/admin/settings/holidays', label: t.adminShell.nav.settingsHolidays },
                ],
              },
              {
                id: 'settings-security',
                href: '/admin/settings/audit',
                label: t.adminShell.nav.settingsSecurity,
                icon: Shield,
                color: 'text-rose-600',
                adminOnly: true,
                subItems: [
                  { href: '/admin/settings/audit', label: t.adminShell.nav.settingsAudit },
                  { href: '/admin/settings/integrations', label: t.adminShell.nav.settingsIntegrations },
                  { href: '/admin/settings/system', label: t.adminShell.nav.settingsSystem },
                ],
              },
              {
                id: 'ai-platform',
                href: '/admin/ai/accounts',
                label: t.adminShell.nav.aiPlatform,
                icon: Sparkles,
                color: 'text-[#C59B48]',
                adminOnly: true,
                subItems: [
                  { href: '/admin/ai/accounts', label: t.adminShell.nav.aiAccounts },
                  { href: '/admin/ai/providers', label: t.adminShell.nav.aiProviders },
                  { href: '/admin/ai/profiles', label: t.adminShell.nav.aiProfiles },
                  { href: '/admin/ai/usage', label: t.adminShell.nav.aiUsage },
                ],
              },
            ]
          : []),
        {
          href: '/admin/ops',
          label: t.adminShell.routes.ops,
          icon: Activity,
          color: 'text-cyan-600',
          badge: t.adminShell.badges.live,
        },
      ],
    },
  ];

  const userDisplayName = staffName || staffEmail || (isEn ? 'Staff Member' : 'عضو الطاقم');
  const initial = userDisplayName.trim().charAt(0).toUpperCase();

  return (
    <aside
      className={cn(
        'admin-sidebar bg-white h-screen sticky top-0 flex flex-col justify-between transition-all duration-300 z-40 select-none shadow-xs shrink-0',
        isEn ? 'border-r border-slate-200/90' : 'border-l border-slate-200/90'
      )}
      style={{
        width: isCollapsed ? '72px' : '260px',
        minWidth: isCollapsed ? '72px' : '260px',
        maxWidth: isCollapsed ? '72px' : '260px',
      }}
      aria-label={isEn ? 'Admin Navigation Sidebar' : 'القائمة الجانبية للإدارة'}
      dir={isEn ? 'ltr' : 'rtl'}
    >
      {/* 1. Header / Clinical Brand Card */}
      <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-gradient-to-b from-slate-50/50 to-white">
        {!isCollapsed ? (
          <Link
            href="/admin/dashboard"
            prefetch={false}
            className="flex items-center gap-3 overflow-hidden group py-1"
            title={`${t.adminShell.drawer.brandName} - ${t.adminShell.drawer.consoleTagline}`}
          >
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden border border-emerald-200 shadow-sm bg-white flex items-center justify-center p-1 group-hover:border-emerald-500 transition-colors shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- Static logo with client-side onError fallback */}
              <img
                src="/logo_Nutri-General_smooth_lines.jpg"
                alt="NutriShift"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.onerror = null;
                  target.src = '/assets/images/logo_Nutri-General_smooth_lines.jpg';
                }}
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="font-bold text-sm tracking-tight text-slate-900 flex items-center gap-1.5 truncate">
                <span>{t.adminShell.drawer.brandName}</span>
                <Badge variant="gold" className="text-[10px] px-1.5 py-0 font-bold shadow-2xs">
                  {t.adminShell.drawer.adminConsoleBadge}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 truncate font-medium">{t.adminShell.drawer.consoleTagline}</p>
            </div>
          </Link>
        ) : (
          <div className="w-full flex justify-center py-1">
            <Link
              href="/admin/dashboard"
              prefetch={false}
              className="relative w-11 h-11 rounded-2xl overflow-hidden border border-emerald-200 shadow-sm bg-white flex items-center justify-center p-1 hover:border-emerald-500 transition-colors"
              title={`${t.adminShell.drawer.brandName} - ${t.adminShell.drawer.adminConsoleBadge}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Static logo with client-side onError fallback */}
              <img
                src="/logo_Nutri-General_smooth_lines.jpg"
                alt="NutriShift"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.onerror = null;
                  target.src = '/assets/images/logo_Nutri-General_smooth_lines.jpg';
                }}
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </Link>
          </div>
        )}

        <button
          type="button"
          onClick={toggleCollapse}
          className={`p-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 transition shadow-2xs shrink-0 ${
            isCollapsed ? 'hidden' : 'block'
          }`}
          title={isEn ? 'Collapse Sidebar' : 'تصغير القائمة'}
          aria-label={isEn ? 'Collapse Sidebar' : 'تصغير القائمة الجانبية'}
        >
          {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Expand trigger when collapsed */}
      {isCollapsed && (
        <div className="flex justify-center py-2 border-b border-slate-100">
          <button
            type="button"
            onClick={toggleCollapse}
            className="p-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 transition shadow-2xs"
            title={isEn ? 'Expand Sidebar' : 'توسيع القائمة'}
            aria-label={isEn ? 'Expand Sidebar' : 'توسيع القائمة الجانبية'}
          >
            {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* 2. Middle Navigation Section with Grouped Cards */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-3">
        {navGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            {!isCollapsed ? (
              <div className="flex items-center gap-2 px-2.5 py-1.5 my-1 rounded-lg bg-gradient-to-r from-slate-100/95 via-emerald-50/40 to-slate-50/90 border border-slate-200/80 shadow-2xs backdrop-blur-xs border-s-[3px] border-s-emerald-600/70">
                <span className={`w-2 h-2 rounded-full ${group.accentColor} shrink-0 ring-2 ring-white/90 shadow-2xs`} />
                <span
                  className="text-[14px] font-black tracking-tight text-slate-800 truncate"
                  style={{ fontFamily: "'Cairo', sans-serif" }}
                >
                  {group.title}
                </span>
              </div>
            ) : (
              <div className="w-8 mx-auto border-t border-slate-200/60 my-2" />
            )}

            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/admin/dashboard' && pathname.startsWith(item.href + '/')) ||
                  (item.href === '/admin/settings/general' && pathname === '/admin/settings') ||
                  (item.href === '/admin/referrals/outbound' &&
                    pathname.startsWith('/admin/referrals/') &&
                    !['/admin/referrals/inbound', '/admin/referrals/directory', '/admin/referrals/analytics'].some((p) =>
                      pathname.startsWith(p)
                    )) ||
                  Boolean(item.subItems?.some((sub) => pathname === sub.href || pathname.startsWith(sub.href + '/')));
                const IconComponent = item.icon;

                return (
                  <React.Fragment key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      title={isCollapsed ? item.label : undefined}
                      aria-label={item.label}
                      className={cn(
                        'flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all group relative',
                        isActive
                          ? cn(
                              'text-emerald-950 font-bold shadow-2xs',
                              isEn
                                ? 'bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent border-l-[3px] border-emerald-600'
                                : 'bg-gradient-to-l from-emerald-500/10 via-emerald-500/5 to-transparent border-r-[3px] border-emerald-600'
                            )
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
                        isCollapsed ? 'justify-center px-0' : ''
                      )}
                    >
                      <div
                        className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isActive
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100/90 group-hover:bg-emerald-50 group-hover:text-emerald-700 text-slate-500'
                        }`}
                      >
                        <IconComponent
                          className={`w-3.5 h-3.5 transition-transform group-hover:scale-110 ${
                            isActive ? 'text-white' : item.color
                          }`}
                        />
                      </div>

                      {!isCollapsed && (
                        <span className={cn('truncate flex-1', isEn ? 'text-left' : 'text-right')}>{item.label}</span>
                      )}

                      {!isCollapsed && item.badge && (
                        <Badge
                          variant={item.badge === t.adminShell.badges.adminBadge ? 'gold' : 'default'}
                          className={cn(
                            'text-[10px] px-2 py-0.5 font-bold shrink-0',
                            isEn ? 'ml-auto' : 'mr-auto',
                            item.badge === t.adminShell.badges.live && 'bg-amber-100 text-amber-800 border-amber-300'
                          )}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </Link>

                    {!isCollapsed && isActive && item.subItems && (
                      <div className={cn(
                        'my-1 space-y-1',
                        isEn
                          ? 'ml-8 mr-2 pl-2 border-l border-slate-200'
                          : 'mr-8 ml-2 pr-2 border-r border-slate-200'
                      )}>
                        {item.subItems.map((sub) => {
                          const isSubActive = pathname === sub.href;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              prefetch={false}
                              className={cn(
                                'block px-2.5 py-1 text-[11px] font-medium rounded-lg transition',
                                isSubActive
                                  ? cn(
                                      'text-purple-700 bg-purple-50/80 font-bold',
                                      isEn
                                        ? 'border-l-2 border-purple-600 -ml-[9px] pl-2'
                                        : 'border-r-2 border-purple-600 -mr-[9px] pr-2'
                                    )
                                  : 'text-slate-500 hover:text-emerald-700 hover:bg-slate-100/60'
                              )}
                            >
                              {sub.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* 3. Bottom Footer / Styled Staff Card & Actions */}
      <div className="p-3 border-t border-slate-200/90 bg-gradient-to-b from-slate-50/80 to-slate-100/90">
        {!isCollapsed ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-amber-500 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  {initial}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs font-bold text-slate-900 truncate">
                  {userDisplayName}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold truncate flex items-center gap-1">
                  <span>●</span>
                  {roleLabel}
                </span>
              </div>
            </div>

            <Separator className="bg-slate-100" />

            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                prefetch={false}
                className="flex-1 text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200/90 shadow-2xs transition flex items-center justify-center gap-1.5 font-semibold truncate"
                title={t.adminShell.topBar.patientPortalLink}
                aria-label={t.adminShell.topBar.patientPortalLink}
              >
                <span>{t.adminShell.topBar.patientPortalLink}</span>
                <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-emerald-600" />
              </Link>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js signout route requires full document navigation */}
              <a
                href="/api/auth/signout"
                className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition shrink-0"
                title={t.adminShell.topBar.logout}
                aria-label={t.adminShell.topBar.logout}
              >
                <LogOut className="w-4 h-4" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2.5 py-1">
            <div className="relative">
              <div
                className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-amber-500 text-white flex items-center justify-center font-bold text-xs shadow-xs"
                title={`${userDisplayName} (${roleLabel})`}
              >
                {initial}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <Link
              href="/dashboard"
              prefetch={false}
              className="p-2 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition border border-transparent hover:border-emerald-200"
              title={t.adminShell.topBar.patientPortalLink}
              aria-label={t.adminShell.topBar.patientPortalLink}
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js signout route requires full document navigation */}
            <a
              href="/api/auth/signout"
              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition border border-transparent hover:border-red-200"
              title={t.adminShell.topBar.logout}
              aria-label={t.adminShell.topBar.logout}
            >
              <LogOut className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>
    </aside>
  );
}
