import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { NavLink } from '@/components/admin/NavLink';
import { Video, FileText, ClipboardList } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';

export interface OnlineCareLayoutProps {
  children: React.ReactNode;
}

export default async function OnlineCareLayout({ children }: OnlineCareLayoutProps) {
  await requireStaff('admin', 'receptionist', 'dietitian');

  const copy = CARE_COPY.ar.online;
  const routes = CARE_CONFIG.routes.online;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-100 flex items-center justify-center text-sky-700 shadow-sm border border-sky-200">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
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
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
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
