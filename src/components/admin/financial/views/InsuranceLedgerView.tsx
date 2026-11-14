'use client';

import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Building2,
  Search,
  Filter,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import type { SalesInvoiceRecord } from '@/modules/admin/financial-types';
import { SYSTEM_INSURANCE_PAYORS } from '@/lib/insurance/system-insurances';

export interface InsuranceLedgerViewProps {
  invoices?: SalesInvoiceRecord[];
  branchName?: string;
}

export function InsuranceLedgerView({ invoices = [], branchName }: InsuranceLedgerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Unpaid'>('All');

  // Filter invoices for insurance coverage
  const insuranceInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const remark = (inv.remarks || '').toLowerCase();
      const cust = (inv.customer || '').toLowerCase();
      const custName = (inv.customer_name || '').toLowerCase();

      const isInsurance =
        remark.includes('تأمين') ||
        remark.includes('insurance') ||
        cust.includes('insurance') ||
        custName.includes('تأمين') ||
        custName.includes('insurance') ||
        inv.items?.some((it) => (it.item_name || '').toLowerCase().includes('تأمين')) ||
        SYSTEM_INSURANCE_PAYORS.some(
          (p) =>
            remark.includes(p.id.toLowerCase()) ||
            remark.includes(p.name.toLowerCase()) ||
            cust.includes(p.id.toLowerCase()) ||
            custName.includes(p.name.toLowerCase())
        );

      if (!isInsurance) return false;

      // Status filter
      if (statusFilter === 'Paid' && inv.status !== 'Paid') return false;
      if (statusFilter === 'Unpaid' && inv.status === 'Paid') return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = inv.name.toLowerCase().includes(q);
        const matchesCust = (inv.customer_name || inv.customer || '').toLowerCase().includes(q);
        const matchesPatient = (inv.patient_name || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCust && !matchesPatient) return false;
      }

      return true;
    });
  }, [invoices, searchQuery, statusFilter]);

  // Aggregate metrics
  const totalBilled = useMemo(() => {
    return insuranceInvoices.reduce((acc, inv) => acc + Number(inv.grand_total || 0), 0);
  }, [insuranceInvoices]);

  const totalOutstanding = useMemo(() => {
    return insuranceInvoices.reduce((acc, inv) => acc + Number(inv.outstanding_amount || 0), 0);
  }, [insuranceInvoices]);

  const totalPaid = Math.max(0, totalBilled - totalOutstanding);

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── KPI Summary Strip for Insurance ── */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl border border-indigo-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-indigo-700 uppercase">إجمالي فواتير التأمين</div>
          <div className="text-xl sm:text-2xl font-black text-indigo-600 font-mono">
            {totalBilled.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">{insuranceInvoices.length} فاتورة مسجلة</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-emerald-700 uppercase">المسدد من التأمين والمريض</div>
          <div className="text-xl sm:text-2xl font-black text-emerald-600 font-mono">
            {totalPaid.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">تحصيلات معتمدة ومطابقة</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-amber-700 uppercase">مستحق التحصيل من الشركات</div>
          <div className="text-xl sm:text-2xl font-black text-amber-600 font-mono">
            {totalOutstanding.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">مطالبات مفتوحة قيد التحويل</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-purple-700 uppercase">نسبة التحصيل الفعلي</div>
          <div className="text-xl sm:text-2xl font-black text-purple-600 font-mono">
            {totalBilled > 0 ? `${Math.round((totalPaid / totalBilled) * 100)}%` : '0%'}
          </div>
          <div className="text-[10px] text-slate-400">معدل استرداد المطالبات</div>
        </div>
      </div>

      {/* ── Main Insurance Claims Table Card ── */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>سجل مطالبات وفواتير التأمين الطبي (Insurance Claims)</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                تتبع الفواتير والخدمات المقدمة لشركات التأمين والنقابات {branchName ? `لفرع ${branchName}` : ''}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-800 text-xs px-2.5 py-1">
                Phase 1 Active Ledger
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-4 sm:px-6 pb-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="بحث برقم الفاتورة، أو اسم المريض، أو شركة التأمين..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-9 h-10 rounded-xl border-slate-200 text-xs bg-slate-50/50 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
              {(['All', 'Paid', 'Unpaid'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    statusFilter === status
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {status === 'All' && 'الكل'}
                  {status === 'Paid' && 'المسددة بالكامل'}
                  {status === 'Unpaid' && 'قيد التحصيل'}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 overflow-hidden bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">رقم الفاتورة</th>
                    <th className="py-3 px-4">المريض</th>
                    <th className="py-3 px-4">شركة التأمين / الجهة</th>
                    <th className="py-3 px-4">إجمالي المطالبة</th>
                    <th className="py-3 px-4">المبلغ المتبقي</th>
                    <th className="py-3 px-4">تاريخ الاستحقاق</th>
                    <th className="py-3 px-4">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {insuranceInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <span>لا توجد فواتير تأمين طبي مسجلة مطابقة</span>
                      </td>
                    </tr>
                  ) : (
                    insuranceInvoices.map((inv) => (
                      <tr key={inv.name} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {inv.name}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {inv.patient_name || inv.customer_name || inv.customer}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                            {inv.customer_name || inv.customer}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-sm">
                          {Number(inv.grand_total || 0).toLocaleString()}{' '}
                          <span className="text-[10px] font-sans text-slate-500">{inv.currency || 'EGP'}</span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-amber-600">
                          {Number(inv.outstanding_amount || 0).toLocaleString()}{' '}
                          <span className="text-[10px] font-sans text-slate-500">{inv.currency || 'EGP'}</span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {formatDateDDMMYYYY(inv.due_date || inv.posting_date)}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${
                              inv.status === 'Paid'
                                ? 'border-emerald-200 text-emerald-700 bg-emerald-50'
                                : 'border-amber-200 text-amber-700 bg-amber-50'
                            }`}
                          >
                            {inv.status === 'Paid' ? 'تم السداد' : 'قيد المطالبة'}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
