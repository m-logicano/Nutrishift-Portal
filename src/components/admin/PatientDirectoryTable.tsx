'use client';

import React, { useTransition } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  User,
  Phone,
  Mail,
  ChevronLeft,
  ChevronRight,
  Eye,
  Calendar,
  Loader2,
} from 'lucide-react';
import type { PatientDoc } from '@/lib/erpnext/types';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface PatientDirectoryTableProps {
  patients: PatientDoc[];
  total: number;
  page: number;
  pageSize: number;
}

export function PatientDirectoryTable({
  patients,
  total,
  page,
  pageSize,
}: PatientDirectoryTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.ceil(total / pageSize);
  const startCount = total === 0 ? 0 : page * pageSize + 1;
  const endCount = Math.min((page + 1) * pageSize, total);

  const goToPage = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newPage > 0) {
      params.set('page', newPage.toString());
    } else {
      params.delete('page');
    }

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const getTierBadge = (tier: string) => {
    switch (tier.toLowerCase()) {
      case 'vip':
        return <Badge variant="gold">VIP (المميز)</Badge>;
      case 'elite':
        return <Badge variant="default">إيليت (Elite)</Badge>;
      case 'intensive':
        return <Badge variant="secondary" className="border-purple-200 text-purple-800 bg-purple-50">مكثف</Badge>;
      case 'starter':
        return <Badge variant="secondary" className="border-teal-200 text-teal-800 bg-teal-50">ستارتر</Badge>;
      default:
        return <Badge variant="outline" className="border-slate-200 text-slate-500">مجاني</Badge>;
    }
  };

  return (
    <Card className="overflow-hidden flex flex-col">
      {/* Table Content */}
      <div className="overflow-x-auto min-h-[300px]">
        {patients.length === 0 ? (
          <div className="text-center py-16 px-4 space-y-3">
            <User className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-semibold text-slate-800">لا يوجد مرضى مطابقين للبحث</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              تأكد من صحة رقم الهاتف، البريد، أو كود المريض، أو جرب إزالة الفلاتر النشطة.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-right py-3.5 pr-6 pl-4 text-slate-700 font-semibold text-xs">المريض</TableHead>
                <TableHead className="text-right py-3.5 px-4 text-slate-700 font-semibold text-xs">بيانات التواصل</TableHead>
                <TableHead className="text-right py-3.5 px-4 text-slate-700 font-semibold text-xs">باقة الاشتراك</TableHead>
                <TableHead className="text-right py-3.5 px-4 text-slate-700 font-semibold text-xs">الحالة</TableHead>
                <TableHead className="text-right py-3.5 px-4 text-slate-700 font-semibold text-xs">تاريخ التسجيل</TableHead>
                <TableHead className="text-left py-3.5 pl-6 pr-4 text-slate-700 font-semibold text-xs">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100 font-sans">
              {patients.map((patient) => {
                const tier = patient.custom_subscription_tier || 'free';
                const isActive = (patient.status || 'Active').toLowerCase() === 'active';

                return (
                  <TableRow
                    key={patient.name}
                    className="hover:bg-slate-50/80 transition group cursor-pointer"
                    onClick={() =>
                      router.push(`/admin/patients/${encodeURIComponent(patient.name)}`)
                    }
                  >
                    {/* Patient Name & ID */}
                    <TableCell className="py-4 pr-6 pl-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition shadow-xs shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-emerald-700 transition">
                            {patient.patient_name || patient.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono flex items-center gap-1.5 mt-0.5">
                            <span>{patient.name}</span>
                            {patient.sex && <span>• {patient.sex}</span>}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    {/* Contact Info */}
                    <TableCell className="py-4 px-4 text-xs">
                      <div className="space-y-1">
                        {patient.mobile ? (
                          <div className="flex items-center gap-1.5 text-slate-700 font-mono">
                            <Phone className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{patient.mobile}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">بدون هاتف</span>
                        )}
                        {patient.email ? (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            <span className="truncate max-w-[180px]">{patient.email}</span>
                          </div>
                        ) : null}
                      </div>
                    </TableCell>

                    {/* Subscription Tier Badge */}
                    <TableCell className="py-4 px-4">
                      {getTierBadge(tier)}
                    </TableCell>

                    {/* Status Badge */}
                    <TableCell className="py-4 px-4">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                          }`}
                        />
                        <span className={`text-xs font-medium ${isActive ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                          {isActive ? 'نشط' : patient.status || 'معطل'}
                        </span>
                      </div>
                    </TableCell>

                    {/* Creation Date */}
                    <TableCell className="py-4 px-4 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {patient.creation
                            ? new Date(patient.creation).toLocaleDateString('ar-EG')
                            : '—'}
                        </span>
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="py-4 pl-6 pr-4 text-left" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="secondary"
                        size="sm"
                        asChild
                        className="gap-1.5 text-xs hover:bg-emerald-600 hover:text-white"
                      >
                        <Link href={`/admin/patients/${encodeURIComponent(patient.name)}`}>
                          <span>عرض الملف</span>
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Pagination Footer */}
      <div className="border-t border-slate-200 bg-slate-50/80 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
        <div>
          عرض <strong className="text-slate-900 font-semibold">{startCount}</strong> إلى{' '}
          <strong className="text-slate-900 font-semibold">{endCount}</strong> من إجمالي{' '}
          <strong className="text-emerald-700 font-semibold">{total}</strong> مريض
        </div>

        <div className="flex items-center gap-2">
          {isPending && <Loader2 className="w-4 h-4 text-emerald-600 animate-spin ml-2" />}

          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(page - 1)}
            disabled={page <= 0 || isPending}
            className="gap-1 text-xs"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </Button>

          <span className="px-2 font-mono text-slate-700">
            {page + 1} / {Math.max(1, totalPages)}
          </span>

          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(page + 1)}
            disabled={page + 1 >= totalPages || isPending}
            className="gap-1 text-xs"
          >
            <span>التالي</span>
            <ChevronLeft className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
