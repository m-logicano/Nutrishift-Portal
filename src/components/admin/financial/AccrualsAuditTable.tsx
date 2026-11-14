'use client';

import React from 'react';
import { FileSpreadsheet, RotateCcw } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { AccrualLineItem } from '@/modules/admin/domain/accruals/accrual-types';
import { formatDateDDMMYYYY } from '@/lib/timezone';

interface Props {
  lineItems: AccrualLineItem[];
  currency?: string;
  isLoading?: boolean;
}

function formatEgp(val: number, currency = 'EGP'): string {
  return new Intl.NumberFormat('ar-EG-u-nu-latn', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(val);
}

export function AccrualsAuditTable({ lineItems, currency = 'EGP', isLoading }: Props) {
  if (isLoading) {
    return (
      <Card className="border-slate-200 p-8 text-center" dir="rtl">
        <p className="text-sm text-slate-500 animate-pulse">جاري تحميل وتدقيق المعاملات...</p>
      </Card>
    );
  }

  if (lineItems.length === 0) {
    return (
      <Card className="border-slate-200 p-8 text-center" dir="rtl">
        <p className="text-sm text-slate-500">لا توجد حركات تحصيل محققة للفترة أو الطبيب المختار.</p>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200/90 shadow-2xs" dir="rtl">
      <CardHeader className="border-b border-slate-100 pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <span>سجل تدقيق المعاملات وتوزيع العمولات (Audit Ledger)</span>
          </CardTitle>
          <Badge variant="outline" className="border-slate-200 text-slate-600 text-xs font-mono">
            {lineItems.length} معاملة
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-600 font-semibold">
                <th className="py-3 px-4">التاريخ</th>
                <th className="py-3 px-3">الفاتورة</th>
                <th className="py-3 px-3">المريض</th>
                <th className="py-3 px-3">الطبيب</th>
                <th className="py-3 px-3">الخدمة</th>
                <th className="py-3 px-3">المحصل</th>
                <th className="py-3 px-3 text-center">الشرط</th>
                <th className="py-3 px-3">نصيب الطبيب</th>
                <th className="py-3 px-3">هامش العيادة</th>
                <th className="py-3 px-4 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lineItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-slate-500 text-[11px] whitespace-nowrap">
                    {formatDateDDMMYYYY(item.postingDate)}
                  </td>
                  <td className="py-3 px-3 font-mono font-medium text-slate-800 text-[11px]">
                    {item.invoiceId}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900">
                    {item.patientName}
                  </td>
                  <td className="py-3 px-3 text-slate-700">
                    {item.practitionerName}
                  </td>
                  <td className="py-3 px-3 text-slate-600 max-w-[140px] truncate">
                    {item.itemName}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold">
                    {item.isReturn ? (
                      <span className="text-rose-600 inline-flex items-center gap-1">
                        <RotateCcw className="w-3 h-3" />
                        <span>{formatEgp(item.collectedAmount, currency)}</span>
                      </span>
                    ) : (
                      <span className="text-slate-900">{formatEgp(item.collectedAmount, currency)}</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-[11px] text-slate-600">
                    {item.appliedScheme === 'percentage' ? `${item.appliedRate}%` : `${item.appliedRate} ج.م`}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-amber-800">
                    {formatEgp(item.doctorShare, currency)}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-emerald-800">
                    {formatEgp(item.clinicMargin, currency)}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {item.status === 'settled' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        مسدد
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        معلق
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
