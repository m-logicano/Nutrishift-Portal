import React from 'react';
import { cookies } from 'next/headers';
import { Stethoscope, FileText, ClipboardList, MapPin } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { NavLink } from '@/components/admin/NavLink';
import { Badge } from '@/components/ui/badge';
import { getClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

export interface ClinicCareLayoutProps {
  children: React.ReactNode;
}

export default async function ClinicCareLayout({
  children,
}: ClinicCareLayoutProps) {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  const [clinicDefaults, cookieStore] = await Promise.all([
    getClinicDefaults(),
    cookies(),
  ]);
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value;
  const isEn = rawLocale?.toLowerCase() === 'en';
  const copy = isEn ? CARE_COPY.en.clinic : CARE_COPY.ar.clinic;
  const routes = CARE_CONFIG.routes.clinic;
  const primaryBranch = getPrimaryBranch(clinicDefaults);

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-sm border border-emerald-200">
            <Stethoscope className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {copy.title}
              </h1>
              <Badge
                variant="outline"
                className="text-[11px] px-2 py-0.5 border-emerald-300 text-emerald-800 bg-emerald-50 font-semibold"
              >
                {copy.badge}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        {/* Active Branch Pill */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shrink-0">
          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
          <span>{isEn ? (primaryBranch.nameEn || primaryBranch.nameAr) : primaryBranch.nameAr}</span>
        </div>
      </div>

      {/* Sub-Navigation Bar (Nested Routes over Query Tabs) */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2.5 overflow-x-auto">
        <NavLink
          href={routes.sessions}
          activeClassName="bg-emerald-50 text-emerald-900 border-emerald-300 font-bold shadow-sm"
        >
          <Stethoscope className="w-4 h-4 text-emerald-600" />
          <span>{copy.tabs.sessions}</span>
        </NavLink>

        <NavLink
          href={routes.assessments}
          activeClassName="bg-emerald-50 text-emerald-900 border-emerald-300 font-bold shadow-sm"
        >
          <FileText className="w-4 h-4 text-emerald-600" />
          <span>{copy.tabs.assessments}</span>
        </NavLink>

        <NavLink
          href={routes.plans}
          activeClassName="bg-emerald-50 text-emerald-900 border-emerald-300 font-bold shadow-sm"
        >
          <ClipboardList className="w-4 h-4 text-emerald-600" />
          <span>{copy.tabs.plans}</span>
        </NavLink>
      </div>

      {/* Route Content */}
      <div>{children}</div>
    </div>
  );
}
