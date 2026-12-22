'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Menu,
  X,
  LayoutDashboard,
  CalendarDays,
  Users,
  FileText,
  Sliders,
  Activity,
  ExternalLink,
  LogOut,
  BellRing,
  Receipt,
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
  Package2,
  Video,
  ArrowUpRight,
  Inbox,
  TrendingUp,
  Sparkles,
} from 'lucide-react';
import { NavLink } from './NavLink';
import { Badge } from '@/components/ui/badge';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { AdminLanguageSwitcher } from './AdminLanguageSwitcher';
import { cn } from '@/lib/utils';
import { canAccessAdminSettings, resolveAdminRoleLabel } from '@/lib/auth/role-label';

interface MobileNavDrawerProps {
  staffRole: string;
  staffName: string;
}

export function MobileNavDrawer({ staffRole, staffName }: MobileNavDrawerProps) {
  const [open, setOpen] = useState(false);
  const { locale, t } = useSafeLocale();
  const isEn = locale === 'en';

  const roleLabel = resolveAdminRoleLabel(staffRole, t.adminShell.roles);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          aria-label={t.adminShell.drawer.openMenuAria}
          className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-200 transition"
        >
          <Menu className="w-5 h-5 text-emerald-600" />
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          dir={isEn ? 'ltr' : 'rtl'}
          className={cn(
            'fixed inset-y-0 z-50 w-full max-w-xs bg-white p-6 flex flex-col justify-between shadow-2xl transition duration-300 ease-in-out font-sans text-slate-900 overflow-y-auto max-h-screen',
            isEn
              ? 'left-0 border-r border-slate-200 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left'
              : 'right-0 border-l border-slate-200 data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right'
          )}
        >
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl overflow-hidden border border-emerald-200 shadow-xs bg-emerald-50/50 flex items-center justify-center p-0.5 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Static logo with client-side onError fallback */}
                  <img
                    src="/logo_Nutri-General_smooth_lines.jpg"
                    alt="NutriShift"
                    className="w-full h-full object-contain rounded-lg"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.onerror = null;
                      target.src = '/assets/images/logo_Nutri-General_smooth_lines.jpg';
                    }}
                  />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    {t.adminShell.drawer.brandName}
                    <Badge variant="gold" className="text-[10px] px-1.5 py-0">
                      {t.adminShell.drawer.adminConsoleBadge}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500">{t.adminShell.drawer.consoleTagline}</p>
                </div>
              </div>

              <Dialog.Close asChild>
                <button
                  aria-label={t.adminShell.drawer.closeMenuAria}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>

            {/* Staff info card */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-xs text-slate-500">{t.adminShell.drawer.activeUserPrefix}</div>
              <div className="text-sm font-bold text-slate-900">{staffName}</div>
              <div className="text-xs text-emerald-700 font-semibold">{roleLabel}</div>
            </div>

            {/* Language Switcher in Mobile Drawer */}
            <div>
              <AdminLanguageSwitcher variant="full" />
            </div>

            {/* Navigation Links */}
            <nav className="flex flex-col gap-1.5">
              <NavLink href="/admin/dashboard" onClick={() => setOpen(false)}>
                <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                <span>{t.adminShell.nav.dashboard}</span>
              </NavLink>

              <NavLink href="/admin/appointments" onClick={() => setOpen(false)}>
                <CalendarDays className="w-4 h-4 text-teal-600" />
                <span>{t.adminShell.nav.appointments}</span>
              </NavLink>

              <NavLink href="/admin/queue" onClick={() => setOpen(false)}>
                <BellRing className="w-4 h-4 text-amber-500" />
                <span>{t.adminShell.nav.queue}</span>
              </NavLink>

              <NavLink href="/admin/patients" onClick={() => setOpen(false)}>
                <Users className="w-4 h-4 text-emerald-600" />
                <span>{t.adminShell.nav.patients}</span>
              </NavLink>

              {/* Case Follow-ups Mobile (متابعة الحالات) */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  {t.adminShell.groups.caseFollowups}
                </div>

                {/* Online Care */}
                <div className="flex flex-col">
                  <NavLink href="/admin/online-care" onClick={() => setOpen(false)}>
                    <Video className="w-4 h-4 text-sky-600" />
                    <span>{t.adminShell.nav.onlineCare}</span>
                  </NavLink>
                  <div className={cn(
                    'my-1 space-y-1',
                    isEn ? 'ml-6 border-l border-slate-200 pl-2' : 'mr-6 border-r border-slate-200 pr-2'
                  )}>
                    <Link
                      href="/admin/online-care/sessions"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      {t.adminShell.nav.onlineCareSessions}
                    </Link>
                    <Link
                      href="/admin/online-care/assessments"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      {t.adminShell.nav.onlineCareAssessments}
                    </Link>
                    <Link
                      href="/admin/online-care/plans"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      {t.adminShell.nav.onlineCarePlans}
                    </Link>
                  </div>
                </div>

                {/* Clinic Care */}
                <div className="flex flex-col">
                  <NavLink href="/admin/clinic-care" onClick={() => setOpen(false)}>
                    <Stethoscope className="w-4 h-4 text-teal-600" />
                    <span>{t.adminShell.nav.clinicCare}</span>
                  </NavLink>
                  <div className={cn(
                    'my-1 space-y-1',
                    isEn ? 'ml-6 border-l border-slate-200 pl-2' : 'mr-6 border-r border-slate-200 pr-2'
                  )}>
                    <Link
                      href="/admin/clinic-care/sessions"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      {t.adminShell.nav.clinicCareSessions}
                    </Link>
                    <Link
                      href="/admin/clinic-care/assessments"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      {t.adminShell.nav.clinicCareAssessments}
                    </Link>
                    <Link
                      href="/admin/clinic-care/plans"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      {t.adminShell.nav.clinicCarePlans}
                    </Link>
                  </div>
                </div>

                {/* Vitals Hub */}
                <NavLink href="/admin/vitals" onClick={() => setOpen(false)}>
                  <Activity className="w-4 h-4 text-rose-600" />
                  <span>{t.adminShell.nav.vitalsHub}</span>
                </NavLink>
              </div>

              {/* Communication Center Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  {t.adminShell.groups.communications}
                </div>

                {/* Notifications & Alerts */}
                <div className="flex flex-col">
                  <NavLink href="/admin/notifications" onClick={() => setOpen(false)}>
                    <Bell className="w-4 h-4 text-amber-600" />
                    <span>{t.adminShell.nav.notifications}</span>
                  </NavLink>
                  <div className={cn(
                    'my-1 space-y-1',
                    isEn
                      ? 'ml-6 border-l border-slate-200 pl-2'
                      : 'mr-6 border-r border-slate-200 pr-2'
                  )}>
                    <Link
                      href="/admin/notifications"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.notificationsInbox}
                    </Link>
                    <Link
                      href="/admin/notifications/broadcast"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.notificationsBroadcast}
                    </Link>
                    <Link
                      href="/admin/notifications/sent"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.notificationsSent}
                    </Link>
                    <Link
                      href="/admin/notifications/preferences"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.notificationsPreferences}
                    </Link>
                  </div>
                </div>

                {/* Campaigns & Messaging */}
                <div className="flex flex-col">
                  <NavLink href="/admin/communications" onClick={() => setOpen(false)}>
                    <MessagesSquare className="w-4 h-4 text-blue-600" />
                    <span>{t.adminShell.nav.communications}</span>
                  </NavLink>
                  <div className={cn(
                    'my-1 space-y-1',
                    isEn
                      ? 'ml-6 border-l border-slate-200 pl-2'
                      : 'mr-6 border-r border-slate-200 pr-2'
                  )}>
                    <Link
                      href="/admin/communications/chat"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.commsChat}
                    </Link>
                    <Link
                      href="/admin/communications/campaigns"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.commsCampaigns}
                    </Link>
                    <Link
                      href="/admin/communications/logs"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.commsLogs}
                    </Link>
                    <Link
                      href="/admin/communications/providers"
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • {t.adminShell.nav.commsProviders}
                    </Link>
                  </div>
                </div>
              </div>

              {/* Medical Referrals & Routing Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  {t.adminShell.groups.referrals}
                </div>
                <NavLink href="/admin/referrals/outbound" onClick={() => setOpen(false)}>
                  <ArrowUpRight className="w-4 h-4 text-indigo-600" />
                  <span>{t.adminShell.nav.referralsOutbound}</span>
                </NavLink>
                <NavLink href="/admin/referrals/inbound" onClick={() => setOpen(false)}>
                  <Inbox className="w-4 h-4 text-blue-600" />
                  <span>{t.adminShell.nav.referralsInbound}</span>
                </NavLink>
                <NavLink href="/admin/referrals/directory" onClick={() => setOpen(false)}>
                  <Building2 className="w-4 h-4 text-teal-600" />
                  <span>{t.adminShell.nav.referralsDirectory}</span>
                </NavLink>
                <NavLink href="/admin/referrals/analytics" onClick={() => setOpen(false)}>
                  <TrendingUp className="w-4 h-4 text-purple-600" />
                  <span>{t.adminShell.nav.referralsAnalytics}</span>
                </NavLink>
              </div>

              {/* Revenue & Treasury Direct items Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  {t.adminShell.groups.financial}
                </div>
                <NavLink href="/admin/subscriptions/pending" onClick={() => setOpen(false)}>
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>{t.adminShell.nav.subscriptions}</span>
                </NavLink>
                <NavLink href="/admin/financial/invoices" onClick={() => setOpen(false)}>
                  <Receipt className="w-4 h-4 text-purple-600" />
                  <span>{t.adminShell.nav.invoices}</span>
                </NavLink>
                <NavLink href="/admin/financial/payments" onClick={() => setOpen(false)}>
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>{t.adminShell.nav.payments}</span>
                </NavLink>
                <NavLink href="/admin/financial/refunds" onClick={() => setOpen(false)}>
                  <RotateCcw className="w-4 h-4 text-rose-600" />
                  <span>{t.adminShell.nav.refunds}</span>
                </NavLink>
                <NavLink href="/admin/financial/closeout" onClick={() => setOpen(false)}>
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>{t.adminShell.nav.closeout}</span>
                </NavLink>
                <NavLink href="/admin/financial/insurance" onClick={() => setOpen(false)}>
                  <Shield className="w-4 h-4 text-blue-600" />
                  <span>{t.adminShell.nav.insurance}</span>
                </NavLink>
                <NavLink href="/admin/financial/accruals" onClick={() => setOpen(false)}>
                  <UserCheck className="w-4 h-4 text-purple-600" />
                  <span>{t.adminShell.nav.accruals}</span>
                </NavLink>
              </div>

              {/* Catalog Direct items Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  {t.adminShell.groups.catalog}
                </div>
                <NavLink href="/admin/catalog/services" onClick={() => setOpen(false)}>
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                  <span>{t.adminShell.nav.catalogServices}</span>
                </NavLink>
                <NavLink href="/admin/catalog/packages" onClick={() => setOpen(false)}>
                  <Package2 className="w-4 h-4 text-purple-600" />
                  <span>{t.adminShell.nav.catalogPackages}</span>
                </NavLink>
                <NavLink href="/admin/catalog/practitioners" onClick={() => setOpen(false)}>
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <span>{t.adminShell.nav.catalogPractitioners}</span>
                </NavLink>
              </div>

              <NavLink href="/admin/documents" onClick={() => setOpen(false)}>
                <FileText className="w-4 h-4 text-amber-600" />
                <span>{t.adminShell.nav.clinicalDocuments}</span>
              </NavLink>

              {canAccessAdminSettings(staffRole) && (
                <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 my-1 rounded-lg bg-gradient-to-r from-slate-100/95 via-emerald-50/40 to-slate-50/90 border border-slate-200/80 shadow-2xs backdrop-blur-xs border-s-[3px] border-s-emerald-600/70 w-full">
                    <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0 ring-2 ring-white/90 shadow-2xs" />
                    <span
                      className="text-[14px] font-black tracking-tight text-slate-800 truncate"
                      style={{ fontFamily: "'Cairo', sans-serif" }}
                    >
                      {t.adminShell.groups.systemConfig}
                    </span>
                  </div>

                  {/* 1. Facility & Ops */}
                  <div className="flex flex-col">
                    <NavLink href="/admin/settings/general" onClick={() => setOpen(false)}>
                      <Building2 className="w-4 h-4 text-purple-600" />
                      <span>{t.adminShell.nav.settingsFacility}</span>
                    </NavLink>
                    <div className={cn(
                      'my-1 space-y-1',
                      isEn
                        ? 'ml-6 border-l border-slate-200 pl-2'
                        : 'mr-6 border-r border-slate-200 pr-2'
                    )}>
                      <Link
                        href="/admin/settings/general"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsGeneral}
                      </Link>
                      <Link
                        href="/admin/settings/queue-display"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsQueueDisplay}
                      </Link>
                      <Link
                        href="/admin/settings/booking-policies"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsBookingPolicies}
                      </Link>
                      <Link
                        href="/admin/settings/currencies"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsCurrencies}
                      </Link>
                    </div>
                  </div>

                  {/* 2. Staff & Privileges */}
                  <div className="flex flex-col">
                    <NavLink
                      href={staffRole === 'admin' ? '/admin/settings/privileges' : '/admin/settings/staff'}
                      onClick={() => setOpen(false)}
                    >
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      <span>{t.adminShell.nav.settingsStaff}</span>
                    </NavLink>
                    <div className={cn(
                      'my-1 space-y-1',
                      isEn
                        ? 'ml-6 border-l border-slate-200 pl-2'
                        : 'mr-6 border-r border-slate-200 pr-2'
                    )}>
                      {staffRole === 'admin' && (
                        <Link
                          href="/admin/settings/privileges"
                          prefetch={false}
                          onClick={() => setOpen(false)}
                          className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                        >
                          • {t.adminShell.nav.settingsPrivileges}
                        </Link>
                      )}
                      <Link
                        href="/admin/settings/staff"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsStaffAccounts}
                      </Link>
                      <Link
                        href="/admin/settings/portal-users"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsPortalUsers}
                      </Link>
                      <Link
                        href="/admin/staff/roster"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsStaffRoster}
                      </Link>
                      <Link
                        href="/admin/settings/holidays"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsHolidays}
                      </Link>
                    </div>
                  </div>

                  {/* 3. Security, Integrations & System */}
                  <div className="flex flex-col">
                    <NavLink href="/admin/settings/audit" onClick={() => setOpen(false)}>
                      <Shield className="w-4 h-4 text-rose-600" />
                      <span>{t.adminShell.nav.settingsSecurity}</span>
                    </NavLink>
                    <div className={cn(
                      'my-1 space-y-1',
                      isEn
                        ? 'ml-6 border-l border-slate-200 pl-2'
                        : 'mr-6 border-r border-slate-200 pr-2'
                    )}>
                      <Link
                        href="/admin/settings/audit"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsAudit}
                      </Link>
                      <Link
                        href="/admin/settings/integrations"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsIntegrations}
                      </Link>
                      <Link
                        href="/admin/settings/system"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.settingsSystem}
                      </Link>
                    </div>
                  </div>

                  {/* 4. Dynamic AI Platform */}
                  <div className="flex flex-col">
                    <NavLink href="/admin/ai/accounts" onClick={() => setOpen(false)}>
                      <Sparkles className="w-4 h-4 text-[#C59B48]" />
                      <span>{t.adminShell.nav.aiPlatform}</span>
                    </NavLink>
                    <div className={cn(
                      'my-1 space-y-1',
                      isEn
                        ? 'ml-6 border-l border-slate-200 pl-2'
                        : 'mr-6 border-r border-slate-200 pr-2'
                    )}>
                      <Link
                        href="/admin/ai/accounts"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.aiAccounts}
                      </Link>
                      <Link
                        href="/admin/ai/providers"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.aiProviders}
                      </Link>
                      <Link
                        href="/admin/ai/profiles"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.aiProfiles}
                      </Link>
                      <Link
                        href="/admin/ai/usage"
                        prefetch={false}
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • {t.adminShell.nav.aiUsage}
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              <NavLink href="/admin/ops" onClick={() => setOpen(false)}>
                <Activity className="w-4 h-4 text-cyan-600" />
                <span>{t.adminShell.routes.ops}</span>
              </NavLink>
            </nav>
          </div>

          {/* Drawer Footer Actions */}
          <div className="space-y-3 pt-6 border-t border-slate-200">
            <Link
              href="/dashboard"
              prefetch={false}
              onClick={() => setOpen(false)}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <span>{t.adminShell.topBar.patientPortalLink}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js signout route requires full document navigation */}
            <a
              href="/api/auth/signout"
              className="w-full py-2.5 px-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.adminShell.topBar.logout}</span>
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
