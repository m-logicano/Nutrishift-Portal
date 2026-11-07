import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { SystemDiagnosticsCard } from '@/components/admin/settings/SystemDiagnosticsCard';
import { Terminal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SETTINGS_COPY } from '@/copy/settings';

export default async function SystemDiagnosticsSettingsPage() {
  await requirePermission('admin:settings:general');

  const defaults = await getClinicDefaults();

  return (
    <div className="space-y-6">
      {/* View Sub-Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-purple-600" />
            <span>{SETTINGS_COPY.tabs.system}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {SETTINGS_COPY.tabDescriptions.system}
          </p>
        </div>
        <Badge variant="gold" className="text-[11px] px-2 py-0.5">
          تشخيص النظام
        </Badge>
      </div>

      {/* Main System Diagnostics Component */}
      <SystemDiagnosticsCard initialDefaults={defaults} />
    </div>
  );
}
