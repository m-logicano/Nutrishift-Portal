import React from 'react';
import { Stethoscope, FileText, ClipboardList, MapPin } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { NavLink } from '@/components/admin/NavLink';
import { Badge } from '@/components/ui/badge';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

export interface ClinicCareLayoutProps {
  children: React.ReactNode;
}

export default async function ClinicCareLayout({
  children,
}: ClinicCareLayoutProps) {
  await requireStaff('admin', 'receptionist', 'dietitian');

  const clinicDefaults = await getClinicDefaults();
  const copy = CARE_COPY.ar.clinic;
  const routes = CARE_CONFIG.routes.clinic;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-sm border border-emerald-200">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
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
          <span>{clinicDefaults.defaultClinicBranch}</span>
        </div>
      </div>

      {/* Sub-Navigation Bar (Nested Routes over Query Tabs) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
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
