import React from 'react';
import { cookies } from 'next/headers';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { NavLink } from '@/components/admin/NavLink';
import { Video, FileText, ClipboardList } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

export interface OnlineCareLayoutProps {
  children: React.ReactNode;
}

export default async function OnlineCareLayout({ children }: OnlineCareLayoutProps) {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  const cookieStore = await cookies();
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const isEn = rawLocale?.toLowerCase() === 'en';
  const copy = CARE_COPY[isEn ? 'en' : 'ar'].online;
  const routes = CARE_CONFIG.routes.online;

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 flex items-center justify-center text-sky-700 shadow-sm border border-sky-200">
              <Video className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  {copy.title}
                </h1>
                <Badge variant="outline" className="text-[11px] px-2 py-0.5 border-sky-300 text-sky-800 bg-sky-50 font-semibold">
                  {copy.badge}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {copy.subtitle}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar (Nested Routes over Query Tabs) */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2.5 overflow-x-auto">
        <NavLink
          href={routes.sessions}
          activeClassName="bg-sky-50 text-sky-900 border-sky-300 font-bold shadow-sm"
        >
          <Video className="w-4 h-4 text-sky-600" />
          <span>{copy.tabs.sessions}</span>
        </NavLink>

        <NavLink
          href={routes.assessments}
          activeClassName="bg-sky-50 text-sky-900 border-sky-300 font-bold shadow-sm"
        >
          <FileText className="w-4 h-4 text-sky-600" />
          <span>{copy.tabs.assessments}</span>
        </NavLink>

        <NavLink
          href={routes.plans}
          activeClassName="bg-sky-50 text-sky-900 border-sky-300 font-bold shadow-sm"
        >
          <ClipboardList className="w-4 h-4 text-sky-600" />
          <span>{copy.tabs.plans}</span>
        </NavLink>
      </div>

      {/* Route Content */}
      <div>{children}</div>
    </div>
  );
}
