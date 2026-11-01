import React, { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import {
  getFinancialOverview,
  getSalesInvoicesList,
  getDailyShiftSummary,
} from '@/modules/admin/financial';
import { FinancialHubManager } from '@/components/admin/financial/FinancialHubManager';

export const metadata = {
  title: 'الشؤون المالية والخزينة | نيوتري شيفت',
  description: 'متابعة حركة الإيرادات والمقبوضات اليومية وتقفيل الخزينة لعيادات نيوتري شيفت',
};

export default async function AdminFinancialPage() {
  const staff = await requireStaff('admin', 'receptionist');
  const defaults = await getClinicDefaults();

  const [metrics, invoices, shiftSummary] = await Promise.all([
    getFinancialOverview(defaults.defaultClinicBranch),
    getSalesInvoicesList({ limit: 50 }),
    getDailyShiftSummary(undefined, defaults.defaultClinicBranch),
  ]);

  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">جاري تحميل البيانات المالية...</div>}>
      <FinancialHubManager
        initialMetrics={metrics}
        initialInvoices={invoices}
        initialShiftSummary={shiftSummary}
        clinicBranches={[defaults.defaultClinicBranch]}
        defaultBranch={defaults.defaultClinicBranch}
        staffRole={staff.staffRole || 'receptionist'}
        staffName={staff.name || staff.email}
        staffEmail={staff.email}
      />
    </Suspense>
  );
}
