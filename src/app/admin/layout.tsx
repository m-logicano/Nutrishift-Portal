import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import {
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { MobileNavDrawer } from '@/components/admin/MobileNavDrawer';
import { CommandPalette } from '@/components/admin/CommandPalette';
import { AdminLanguageSwitcher } from '@/components/admin/AdminLanguageSwitcher';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { AdminBodyClass } from '@/components/admin/AdminBodyClass';
import { AdminPermissionsProvider } from '@/components/auth/PermissionGate';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import { resolveEffectivePermissions } from '@/modules/auth/application/permission-engine';
import { getClinicDefaults, getActiveBranch } from '@/modules/admin/clinic-settings';
import { ImpersonationBanner } from '@/components/admin/ImpersonationBanner';
import {
  AdminTopBarStartPills,
  AdminTopBarEndPills,
} from '@/components/admin/AdminTopBarContextPills';
import type { SupportedLocale } from '@/lib/i18n/types';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();
  const [defaults, impersonation, cookieStore] = await Promise.all([
    getClinicDefaults(),
    getActiveImpersonationSession(),
    cookies(),
  ]);
  const effectiveRole = impersonation?.assumedRole || staff.staffRole;
  const permContext = await resolveEffectivePermissions(
    impersonation?.assumedUserId || staff.userId,
    effectiveRole,
    Boolean(impersonation),
    impersonation ? undefined : staff.email
  );

  const activeBranchId = cookieStore.get('nutrishift_active_branch_id')?.value;
  const activeBranch = getActiveBranch(defaults, activeBranchId);

  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const supported: SupportedLocale[] = ['sa', 'eg', 'ae', 'ar', 'en'];
  const activeLocale: SupportedLocale =
    rawLocale && supported.includes(rawLocale.toLowerCase() as SupportedLocale)
      ? (rawLocale.toLowerCase() as SupportedLocale)
      : 'eg';
  const isEn = activeLocale === 'en';
  const t = getPortalTranslations(activeLocale);

  return (
    <AdminPermissionsProvider value={permContext}>
      <div
        className="admin-root min-h-screen bg-[#F8FAFC] text-slate-900 flex w-full"
        dir={isEn ? 'ltr' : 'rtl'}
        lang={isEn ? 'en' : 'ar'}
        style={{ backgroundColor: '#F8FAFC', color: '#0F172A', width: '100%', minHeight: '100vh' }}
      >
      {/* Ensure html.is-admin is attached for robust cross-browser rem/font-size scaling */}
      <AdminBodyClass />

      {/* Desktop Sidebar (hidden on mobile, visible on lg+) */}
      <div className="hidden lg:block shrink-0">
        <AdminSidebar
          staffRole={effectiveRole}
          staffName={staff.name || undefined}
          staffEmail={staff.email}
        />
      </div>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden">
        {/* Sticky Impersonation Alert Banner */}
        {impersonation && <ImpersonationBanner session={impersonation} />}

        {/* Streamlined Top Bar with Glassmorphism */}
        <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-30 w-full shadow-2xs">
          <div className="px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between w-full gap-4">
            {/* Start: Mobile Hamburger Drawer, Branch Badge (1st) & Active Module (2nd) */}
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="lg:hidden">
                <MobileNavDrawer
                  staffRole={effectiveRole}
                  staffName={staff.name || staff.email}
                />
              </div>
              <AdminTopBarStartPills
                branchName={activeBranch.nameAr}
                branches={defaults.branches}
              />
            </div>

            {/* End: Shift Hours & Date (aligned end) + Quick Search, Status Pill & Mobile Actions */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <AdminTopBarEndPills
                workingHoursStart={activeBranch.workingHoursStart}
                workingHoursEnd={activeBranch.workingHoursEnd}
                appointmentDurationMinutes={defaults.defaultAppointmentDurationMinutes}
              />

              <CommandPalette />

              {/* Interactive Admin Language Switcher (AR/EN) */}
              <AdminLanguageSwitcher />

              {/* Real-time In-App Notification Bell */}
              <NotificationBell userId={staff.userId || staff.email || 'admin'} />

              {/* Status Pill on Desktop */}
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
                <span>{t.adminShell.topBar.connectedServer}</span>
              </div>

              {/* Mobile Only Quick Actions */}
              <div className="flex lg:hidden items-center gap-1.5">
                <Link
                  href="/dashboard"
                  prefetch={false}
                  className="text-xs px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200/90 shadow-2xs transition flex items-center gap-1 font-medium"
                  title={t.adminShell.topBar.patientPortalLink}
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </Link>

                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js signout route requires full document navigation */}
                <a
                  href="/api/auth/signout"
                  className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition shrink-0"
                  title={t.adminShell.topBar.logout}
                >
                  <LogOut className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </header>

        {/* Main Clinical Console Workspace */}
        <main
          className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1440px] mx-auto"
          style={{ maxWidth: '1440px', width: '100%' }}
        >
          {children}
        </main>
      </div>
      </div>
    </AdminPermissionsProvider>
  );
}
