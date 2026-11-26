import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { BranchesManagementView } from '@/app/admin/settings/branches/views/BranchesManagementView';
import { MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SETTINGS_COPY } from '@/copy/settings';

export const metadata = {
  title: 'فروع ومقرات المنشأة والتشغيل | Nutrishift Clinic Portal',
  description: 'إدارة الفروع الفيزيائية التابعة للمنشأة ومواعيد العمل وغرف الكشف',
};

export default async function ClinicBranchesSettingsPage() {
  await requirePermission('admin:settings:general');

  const defaults = await getClinicDefaults();

  return (
    <div className="space-y-6">
      {/* Sub-Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-purple-600" />
            <span>{SETTINGS_COPY.tabs.branches}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {SETTINGS_COPY.tabDescriptions.branches}
          </p>
        </div>
        <Badge variant="gold" className="text-[11px] px-2 py-0.5">
          {defaults.branches?.length || 0} فروع مسجلة
        </Badge>
      </div>

      {/* Main View */}
      <BranchesManagementView initialBranches={defaults.branches || []} />
    </div>
  );
}
