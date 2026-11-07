import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { CurrenciesForm } from '@/components/admin/settings/CurrenciesForm';
import { Coins } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SETTINGS_COPY } from '@/copy/settings';

export default async function CurrenciesSettingsPage() {
  await requirePermission('admin:settings:general');

  const defaults = await getClinicDefaults();

  return (
    <div className="space-y-6">
      {/* View Sub-Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-600" />
            <span>{SETTINGS_COPY.tabs.currencies}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {SETTINGS_COPY.tabDescriptions.currencies}
          </p>
        </div>
        <Badge variant="gold" className="text-[11px] px-2 py-0.5">
          العملات وأسعار الصرف
        </Badge>
      </div>

      {/* Main Currencies Form */}
      <CurrenciesForm initialDefaults={defaults} />
    </div>
  );
}
