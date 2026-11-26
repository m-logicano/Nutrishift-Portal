import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { NavLink } from '@/components/admin/NavLink';
import { FileText, Sliders, ClipboardCheck, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { ReseedDefaultsButton } from './ReseedDefaultsButton';

export interface AssessmentsSettingsLayoutProps {
  children: React.ReactNode;
}

export default async function AssessmentsSettingsLayout({
  children,
}: AssessmentsSettingsLayoutProps) {
  await requirePermission('admin:settings:general');

  const copy = assessmentsCopyAr.settings;

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header with Title and Reseed Defaults Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700 shadow-sm border border-purple-200">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {copy.headerTitle}
              </h1>
              <Badge variant="outline" className="text-[11px] px-2 py-0.5 border-purple-300 text-purple-800 bg-purple-50 font-semibold">
                ERPNext Sync
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {copy.headerSubtitle}
            </p>
          </div>
        </div>

        <ReseedDefaultsButton />
      </div>

      {/* Nested Route Tabs: Forms Catalog vs Assignment Rules */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <NavLink
          href="/admin/settings/assessments/forms"
          activeClassName="bg-purple-50 text-purple-900 border-purple-300 font-bold shadow-sm"
        >
          <FileText className="w-4 h-4 text-purple-600" />
          <span>{copy.navForms}</span>
        </NavLink>

        <NavLink
          href="/admin/settings/assessments/rules"
          activeClassName="bg-purple-50 text-purple-900 border-purple-300 font-bold shadow-sm"
        >
          <Sliders className="w-4 h-4 text-purple-600" />
          <span>{copy.navRules}</span>
        </NavLink>

        <NavLink
          href="/admin/settings/assessments/clinical-actions"
          activeClassName="bg-purple-50 text-purple-900 border-purple-300 font-bold shadow-sm"
        >
          <Sparkles className="w-4 h-4 text-purple-600" />
          <span>{assessmentsCopyAr.clinicalActions.tabTitle}</span>
        </NavLink>
      </div>

      {/* View Content */}
      <div className="min-h-[500px]">
        {children}
      </div>
    </div>
  );
}
