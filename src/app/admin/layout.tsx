import React from 'react';
import Link from 'next/link';
import { requireStaff } from '@/lib/auth/guards';
import {
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { MobileNavDrawer } from '@/components/admin/MobileNavDrawer';
import { CommandPalette } from '@/components/admin/CommandPalette';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { AdminBodyClass } from '@/components/admin/AdminBodyClass';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { ImpersonationBanner } from '@/components/admin/ImpersonationBanner';
import {
  AdminTopBarStartPills,
  AdminTopBarEndPills,
} from '@/components/admin/AdminTopBarContextPills';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();
  const [defaults, impersonation] = await Promise.all([
    getClinicDefaults(),
    getActiveImpersonationSession(),
  ]);
  const effectiveRole = impersonation?.assumedRole || staff.staffRole;

  return (
    <div
      className="admin-root min-h-screen bg-[#F8FAFC] text-slate-900 flex font-sans w-full"
      dir="rtl"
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
              <AdminTopBarStartPills branchName={defaults.defaultClinicBranch} />
            </div>

            {/* End: Shift Hours & Date (aligned end) + Quick Search, Status Pill & Mobile Actions */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <AdminTopBarEndPills
                workingHoursStart={defaults.workingHoursStart}
                workingHoursEnd={defaults.workingHoursEnd}
                appointmentDurationMinutes={defaults.defaultAppointmentDurationMinutes}
              />

              <CommandPalette />

              {/* Real-time In-App Notification Bell */}
              <NotificationBell userId={staff.userId || staff.email || 'admin'} />

              {/* Status Pill on Desktop */}
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
                <span>متصل بالخادم</span>
              </div>

              {/* Mobile Only Quick Actions */}
              <div className="flex lg:hidden items-center gap-1.5">
                <Link
                  href="/dashboard"
                  className="text-xs px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200/90 shadow-2xs transition flex items-center gap-1 font-medium"
                  title="بوابة المرضى"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </Link>

                <Link
                  href="/api/auth/signout"
                  className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition shrink-0"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </Link>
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
  );
}
