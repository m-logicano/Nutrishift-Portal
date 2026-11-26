'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Receipt,
  CreditCard,
  RotateCcw,
  Printer,
  FileX,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import type { SalesInvoiceRecord } from '@/modules/admin/financial-types';

interface Props {
  invoices: SalesInvoiceRecord[];
  staffRole?: string;
  onRecordPayment: (invoice: SalesInvoiceRecord) => void;
  onPrintReceipt: (invoice: SalesInvoiceRecord) => void;
  onIssueRefund?: (invoice: SalesInvoiceRecord) => void;
}

type StatusTab = 'All' | 'Unpaid' | 'Paid' | 'Return';

export function SalesInvoicesTable({
  invoices,
  staffRole = 'receptionist',
  onRecordPayment,
  onPrintReceipt,
  onIssueRefund,
}: Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeStatusTab, setActiveStatusTab] = useState<StatusTab>('All');

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Status filter
      if (activeStatusTab === 'Unpaid') {
        const isUnpaid =
          inv.status === 'Unpaid' || inv.status === 'Overdue' || inv.outstanding_amount > 0;
        if (!isUnpaid) return false;
      } else if (activeStatusTab === 'Paid') {
        if (inv.status !== 'Paid' && inv.outstanding_amount > 0) return false;
      } else if (activeStatusTab === 'Return') {
        if (inv.status !== 'Return' && !(inv.grand_total < 0)) return false;
      }

      // Search query filter
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.trim().toLowerCase();
        const matchName = inv.name.toLowerCase().includes(q);
        const matchCustomer = (inv.customer_name || '').toLowerCase().includes(q);
        const matchPatient = (inv.patient_name || '').toLowerCase().includes(q);
        const matchCode = inv.customer.toLowerCase().includes(q);
        if (!matchName && !matchCustomer && !matchPatient && !matchCode) return false;
      }

      return true;
    });
  }, [invoices, activeStatusTab, searchQuery]);

  const renderStatusBadge = (inv: SalesInvoiceRecord) => {
    if (inv.status === 'Return' || inv.grand_total < 0) {
      return (
        <Badge variant="outline" className="border-purple-300 text-purple-800 bg-purple-50 text-[11px]">
          مرتجع / إشعار دائن
        </Badge>
      );
    }
    if (inv.status === 'Paid' || inv.outstanding_amount === 0) {
      return (
        <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px]">
          مسددة بالكامل
        </Badge>
      );
    }
    if (inv.outstanding_amount > 0 && inv.outstanding_amount < inv.grand_total) {
      return (
        <Badge variant="secondary" className="border-amber-200 text-amber-800 bg-amber-50 text-[11px]">
          مسددة جزئياً
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="border-rose-200 text-rose-800 bg-rose-50 text-[11px]">
        غير مسددة
      </Badge>
    );
  };

  return (
    <Card className="border-slate-200/90 shadow-2xs overflow-hidden" dir="rtl">
      <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-slate-900 tracking-tight">
              سجل فواتير المبيعات والمقبوضات
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              عرض فواتير الكشوفات، الباقات الطبية، وحالات السداد المسجلة في ERPNext
            </p>
          </div>
        </div>

        {/* Search & Status Quick Filter Switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              placeholder="بحث برقم الفاتورة أو اسم المريض..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pr-9 h-9 text-xs rounded-xl bg-white border-slate-200"
            />
          </div>

          <div className="flex items-center p-1 bg-slate-200/70 rounded-xl border border-slate-200/90 shrink-0 text-xs font-semibold">
            {(['All', 'Unpaid', 'Paid', 'Return'] as StatusTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveStatusTab(tab)}
                className={`px-3 py-1 rounded-lg transition-all ${
                  activeStatusTab === tab
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'All'
                  ? 'الكل'
                  : tab === 'Unpaid'
                  ? 'غير مسددة'
                  : tab === 'Paid'
                  ? 'مسددة'
                  : 'مرتجع'}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {filteredInvoices.length === 0 ? (
          <div className="text-center py-16 px-4 space-y-2">
            <FileX className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-700">لا توجد فواتير مطابقة للبحث أو الفلتر</div>
            <p className="text-xs text-slate-400">جرب البحث بكلمات أخرى أو تغيير تبويب الفلترة أعلاه.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/75 hover:bg-slate-50/75 text-[11px] font-bold text-slate-600">
                  <TableHead className="text-right py-3 pr-4">كود الفاتورة</TableHead>
                  <TableHead className="text-right py-3">المريض / العميل</TableHead>
                  <TableHead className="text-right py-3">تاريخ الإصدار</TableHead>
                  <TableHead className="text-right py-3">الإجمالي</TableHead>
                  <TableHead className="text-right py-3">المتبقي</TableHead>
                  <TableHead className="text-right py-3">الحالة</TableHead>
                  <TableHead className="text-center py-3 pl-4">الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 font-sans text-xs">
                {filteredInvoices.map((inv) => {
                  const hasOutstanding = Number(inv.outstanding_amount || 0) > 0;
                  const isReturn = inv.status === 'Return' || inv.grand_total < 0;

                  return (
                    <TableRow key={inv.name} className="hover:bg-slate-50/80 transition-colors">
                      {/* Invoice Code */}
                      <TableCell className="py-3.5 pr-4 font-mono font-bold text-slate-900">
                        {inv.name}
                      </TableCell>

                      {/* Patient Name & Customer Code */}
                      <TableCell className="py-3.5">
                        <div className="font-semibold text-slate-900">
                          {inv.patient ? (
                            <PatientProfileLink
                              patientId={inv.patient}
                              patientName={inv.patient_name || inv.customer_name || inv.customer}
                              className="font-semibold text-slate-900"
                            />
                          ) : (
                            <span>{inv.patient_name || inv.customer_name || inv.customer}</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {inv.patient || inv.customer}
                        </div>
                      </TableCell>

                      {/* Posting Date */}
                      <TableCell className="py-3.5 text-slate-600 font-mono text-[11px]">
                        {formatDateDDMMYYYY(inv.posting_date)}
                      </TableCell>

                      {/* Grand Total */}
                      <TableCell className="py-3.5 font-mono font-bold text-slate-900">
                        {inv.grand_total} {inv.currency || 'EGP'}
                      </TableCell>

                      {/* Outstanding Amount */}
                      <TableCell className="py-3.5 font-mono font-semibold">
                        <span className={hasOutstanding ? 'text-rose-600 font-bold' : 'text-slate-400'}>
                          {inv.outstanding_amount} {inv.currency || 'EGP'}
                        </span>
                      </TableCell>

                      {/* Status */}
                      <TableCell className="py-3.5">
                        {renderStatusBadge(inv)}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="py-3.5 pl-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {hasOutstanding && !isReturn && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => onRecordPayment(inv)}
                              className="h-8 px-2.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>تحصيل</span>
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onPrintReceipt(inv)}
                            className="h-8 px-2 rounded-lg text-slate-600 hover:text-slate-900 border-slate-200"
                            title="طباعة إيصال"
                          >
                            <Printer className="w-3.5 h-3.5 text-slate-500" />
                          </Button>

                          {staffRole === 'admin' && !isReturn && onIssueRefund && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => onIssueRefund(inv)}
                              className="h-8 px-2 rounded-lg text-rose-600 hover:text-rose-800 hover:bg-rose-50"
                              title="إصدار استرداد / إشعار دائن"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
