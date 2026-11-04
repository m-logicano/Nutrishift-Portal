'use client';

import React from 'react';
import { UserCheck, CheckCircle2, Clock, ArrowUpRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PractitionerAccrualSummary } from '@/modules/admin/domain/accruals/accrual-types';

interface Props {
  summaries: PractitionerAccrualSummary[];
  onSettle: (summary: PractitionerAccrualSummary) => void;
  currency?: string;
}

function formatEgp(val: number, currency = 'EGP'): string {
  return new Intl.NumberFormat('ar-EG-u-nu-latn', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(val);
}

export function PractitionerAccrualsTable({ summaries, onSettle, currency = 'EGP' }: Props) {
  if (summaries.length === 0) {
    return (
      <Card className="border-slate-200 p-8 text-center" dir="rtl">
        <p className="text-sm text-slate-500">لا يوجد أطباء مسجلين أو بيانات كشوفات للفترة المحددة.</p>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200/90 shadow-2xs" dir="rtl">
      <CardHeader className="border-b border-slate-100 pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-amber-600" />
            <span>ملخص مستحقات الأطباء والممارسين الصحيين</span>
          </CardTitle>
          <Badge variant="outline" className="border-slate-200 text-slate-600 text-xs font-mono">
            {summaries.length} أطباء
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-600 font-semibold">
                <th className="py-3 px-4">الطبيب / الممارس</th>
                <th className="py-3 px-3 text-center">الجلسات</th>
                <th className="py-3 px-3">إجمالي التحصيل</th>
                <th className="py-3 px-3">مستحقات الطبيب</th>
                <th className="py-3 px-3">عائد العيادة</th>
                <th className="py-3 px-3 text-center">النسبة</th>
                <th className="py-3 px-3 text-center">حالة الصرف</th>
                <th className="py-3 px-4 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaries.map((s) => (
                <tr key={s.practitionerId} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{s.practitionerName}</div>
                    <div className="text-[11px] text-slate-500">{s.specialty || 'تغذية علاجية'}</div>
                  </td>
                  <td className="py-3 px-3 text-center font-mono font-medium">
                    {s.totalEncounters}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-slate-900">
                    {formatEgp(s.grossCollected, currency)}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-amber-800">
                    {formatEgp(s.totalDoctorShare, currency)}
                    {s.pendingDoctorShare > 0 && (
                      <div className="text-[10px] text-amber-600 font-normal">
                        معلق: {formatEgp(s.pendingDoctorShare, currency)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-emerald-800">
                    {formatEgp(s.totalClinicMargin, currency)}
                  </td>
                  <td className="py-3 px-3 text-center font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                      {s.effectiveCommissionRate.toFixed(0)}%
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center">
                    {s.pendingDoctorShare > 0 ? (
                      <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-[11px] gap-1">
                        <Clock className="w-3 h-3" />
                        <span>قيد الصرف</span>
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px] gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>تمت التسوية</span>
                      </Badge>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={s.pendingDoctorShare <= 0}
                      onClick={() => onSettle(s)}
                      className="h-7 text-xs border-amber-300 text-amber-900 hover:bg-amber-50 hover:text-amber-950 font-medium"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                      <span>تسوية</span>
                    </Button>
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
