import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { IntegrationsHealthCard } from '@/components/admin/settings/IntegrationsHealthCard';
import { Activity } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SETTINGS_COPY } from '@/copy/settings';

export default async function IntegrationsSettingsPage() {
  await requirePermission('admin:settings:general');

  return (
    <div className="space-y-6">
      {/* View Sub-Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" />
            <span>{SETTINGS_COPY.tabs.integrations}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {SETTINGS_COPY.tabDescriptions.integrations}
          </p>
        </div>
        <Badge variant="gold" className="text-[11px] px-2 py-0.5">
          حالة التكاملات
        </Badge>
      </div>

      {/* Main Integrations Health Component */}
      <IntegrationsHealthCard />
    </div>
  );
}
