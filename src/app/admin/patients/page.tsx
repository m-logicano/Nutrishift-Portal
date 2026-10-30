import React from 'react';
import Link from 'next/link';
import { requireStaff } from '@/lib/auth/guards';
import { listPatients } from '@/modules/admin/patient-directory';
import { PatientSearchInput } from '@/components/admin/PatientSearchInput';
import { PatientDirectoryTable } from '@/components/admin/PatientDirectoryTable';
import { Users, PlusCircle, ShieldCheck, UserCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
  await requireStaff();

  const resolvedParams = await searchParams;
  const page = parseInt(resolvedParams.page || '0', 10);
  const search = resolvedParams.search || '';
  const tier = resolvedParams.tier || 'all';
  const status = resolvedParams.status || 'all';

  const result = await listPatients({
    search,
    tier,
    status,
    page: isNaN(page) ? 0 : page,
    pageSize: 20,
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              سجل المرضى وملفات العيادة
            </h1>
            <Badge variant="gold" className="text-[11px] px-2 py-0.5">
              ERPNext Live
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            البحث في قاعدة بيانات المرضى الموحدة في ERPNext، متابعة باقات الاشتراك، والوصول الفوري للملفات الإكلينيكية.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="default" asChild className="gap-2 font-semibold shadow-xs">
            <Link href="/admin/appointments">
              <PlusCircle className="w-4 h-4" />
              <span>حجز كشف جديد</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Stats Row (Canonical shadcn <Card>) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 font-medium">إجمالي المرضى بالمنظومة</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{result.total}</div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 font-medium">المرضى بالصفحة الحالية</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{result.patients.length}</div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-600">
              <UserCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 font-medium">حالة الفلترة والبحث</div>
              <div className="text-xs font-semibold text-amber-800 mt-2 truncate max-w-[180px]">
                {search ? `بحث: "${search}"` : tier !== 'all' ? `باقة: ${tier}` : 'عرض شامل بدون تصفية'}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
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
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
      />
    </div>
  );
}
