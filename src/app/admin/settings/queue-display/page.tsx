import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { QueueSignageForm } from '@/components/admin/settings/QueueSignageForm';
import { Tv } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SETTINGS_COPY } from '@/copy/settings';

export default async function QueueDisplaySettingsPage() {
  await requirePermission('admin:settings:general');

  const defaults = await getClinicDefaults();

  return (
    <div className="space-y-6">
      {/* View Sub-Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Tv className="w-4 h-4 text-indigo-600" />
            <span>{SETTINGS_COPY.tabs.queueDisplay}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {SETTINGS_COPY.tabDescriptions.queueDisplay}
          </p>
        </div>
        <Badge variant="gold" className="text-[11px] px-2 py-0.5">
          شاشات الانتظار
        </Badge>
      </div>

      {/* Main Queue Signage Form */}
      <QueueSignageForm initialDefaults={defaults} />
    </div>
  );
}
