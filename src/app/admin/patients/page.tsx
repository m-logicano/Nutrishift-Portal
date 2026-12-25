import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import {
  hasPermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { listPatients } from '@/modules/admin/patient-directory';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';
import type { CustomerSubscriptionRecord } from '@/modules/subscriptions/domain/customer-subscription.port';
import { PatientSearchInput } from '@/components/admin/PatientSearchInput';
import { PatientDirectoryTable } from '@/components/admin/PatientDirectoryTable';
import { PatientsHeaderActions } from '@/components/admin/PatientsHeaderActions';
import { Users, ShieldCheck, UserCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface PageProps {
  searchParams: Promise<{
    search?: string;
    tier?: string;
    status?: string;
    page?: string;
  }>;
}

export default async function AdminPatientsPage({ searchParams }: PageProps) {
  const [staff, { locale }, impersonation, resolvedParams] = await Promise.all([
    requireStaff(),
    resolveAdminLocale(),
    getActiveImpersonationSession(),
    searchParams,
  ]);

  const isImpersonating = Boolean(impersonation);
  const permContext = await resolveEffectivePermissions(
    isImpersonating ? impersonation?.assumedUserId || '' : staff.userId || staff.email,
    isImpersonating ? impersonation?.assumedRole || staff.staffRole : staff.staffRole,
    isImpersonating,
    isImpersonating ? undefined : staff.email
  );
  const canDeletePatient = hasPermission(permContext, 'clinical:patients:delete');
  const canDeactivatePatient = hasPermission(permContext, 'clinical:patients:deactivate');

  const page = parseInt(resolvedParams.page || '0', 10);
  const search = resolvedParams.search || '';
  const tier = resolvedParams.tier || 'all';
  const status = resolvedParams.status || 'Active';

  const [result, defaults] = await Promise.all([
    listPatients({
      search,
      tier,
      status,
      page: isNaN(page) ? 0 : page,
      pageSize: 20,
    }),
    getClinicDefaults(),
  ]);

  const customerIds = result.patients
    .map((p) => p.customer)
    .filter((id): id is string => Boolean(id));
  const subscriptionsMap =
    await erpnextSubscriptionGateway.getActiveSubscriptionsByCustomers(customerIds);
  const subscriptionsByCustomer: Record<string, CustomerSubscriptionRecord> =
    Object.fromEntries(subscriptionsMap);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/90 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 shadow-2xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-950 tracking-tight">
                  سجل المرضى وملفات العيادة
                </h1>
                <Badge variant="default" className="text-[11px] px-2.5 py-0.5 font-bold border-emerald-300 bg-emerald-50 text-emerald-800">
                  ERPNext Live
                </Badge>
              </div>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                البحث في قاعدة بيانات المرضى الموحدة في ERPNext، متابعة باقات الاشتراك، والوصول الفوري للملفات الإكلينيكية.
              </p>
            </div>
          </div>
        </div>

        {/* Header Actions: Create Patient & Quick Create */}
        <PatientsHeaderActions />
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all bg-white">
          <CardContent className="p-4.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-700 font-bold uppercase tracking-wider">إجمالي المرضى بالمنظومة</div>
              <div className="text-3xl font-black text-slate-950 mt-1">{result.total}</div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all bg-white">
          <CardContent className="p-4.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-700 font-bold uppercase tracking-wider">المرضى بالصفحة الحالية</div>
              <div className="text-3xl font-black text-emerald-800 mt-1">{result.patients.length}</div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800">
              <UserCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all bg-white">
          <CardContent className="p-4.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-700 font-bold uppercase tracking-wider">حالة الفلترة والبحث</div>
              <div className="text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300/80 px-2.5 py-1 rounded-lg mt-2 inline-block truncate max-w-[200px]">
                {search
                  ? `بحث: "${search}"`
                  : tier !== 'all'
                    ? `باقة: ${tier}`
                    : status === 'Active'
                      ? 'حالة: نشط'
                      : status === 'Disabled'
                        ? 'حالة: معطل / غير نشط'
                        : 'عرض شامل بدون تصفية'}
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filters */}
      <PatientSearchInput />

      {/* Patients Table */}
      <PatientDirectoryTable
        patients={result.patients}
        subscriptionsByCustomer={subscriptionsByCustomer}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
        defaults={defaults}
        canDeletePatient={canDeletePatient}
        canDeactivatePatient={canDeactivatePatient}
        locale={locale}
      />
    </div>
  );
}
