import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getCatalogItems } from '@/modules/catalog/service';
import { ClinicSettingsForm } from '@/components/admin/ClinicSettingsForm';
import { CatalogConfigPanel } from '@/components/admin/settings/CatalogConfigPanel';
import { PractitionerServicesPanel } from '@/components/admin/settings/PractitionerServicesPanel';
import { PractitionerPricingPanel } from '@/components/admin/settings/PractitionerPricingPanel';
import { Sliders, Code2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default async function AdminSettingsPage() {
  await requireStaff('admin');

  const [defaults, catalogItems] = await Promise.all([
    getClinicDefaults(),
    getCatalogItems(),
  ]);

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-6 h-6 text-purple-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              إعدادات العيادة والقيم الافتراضية
            </h1>
            <Badge variant="gold" className="text-[11px] px-2 py-0.5">
              ERPNext Config
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            تعديل القيم المسبقة المخزنة كـ JSON في ERPNext لضمان تجربة حجز سريعة لموظفي الاستقبال بدون فوضى الحقول.
          </p>
        </div>
      </div>

      {/* 1. Core Clinic Settings Form */}
      <ClinicSettingsForm initialDefaults={defaults} />

      {/* 2. Catalog & Item Groups Filtering Panel */}
      <CatalogConfigPanel
        initialConfig={defaults.catalogConfig}
        initialFxRate={defaults.fxRateEgpToUsd}
      />

      {/* 3. Practitioner -> Service Mapping Panel */}
      <PractitionerServicesPanel
        practitioners={defaults.activePractitioners}
        initialMap={defaults.practitionerServices || {}}
        availableItems={catalogItems}
      />

      {/* 4. Practitioner Price & Duration Overrides Panel */}
      <PractitionerPricingPanel
        practitioners={defaults.activePractitioners}
        catalogItems={catalogItems}
        initialPricing={defaults.practitionerPricing || {}}
      />

      {/* 5. Raw JSON Config Viewer (Read-only reference) */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <Code2 className="w-4 h-4 text-purple-600" />
            <span>المعاينة الحية لملف التكوين (JSON Schema in ERPNext Note)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <pre
            className="p-4 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono overflow-x-auto border border-slate-800 text-left"
            dir="ltr"
          >
            {JSON.stringify(defaults, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
