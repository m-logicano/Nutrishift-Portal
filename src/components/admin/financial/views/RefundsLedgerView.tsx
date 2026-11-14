'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  RotateCcw,
  Search,
  PlusCircle,
  RefreshCw,
  AlertCircle,
  FileText,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { getRefundCreditNotesAction } from '@/actions/financial';
import type { RefundCreditNoteRecord } from '@/modules/admin/financial-refunds';

export interface RefundsLedgerViewProps {
  onIssueRefund?: () => void;
  branchName?: string;
  initialRecords?: RefundCreditNoteRecord[];
  initialTotalRefundAmount?: number;
}

export function RefundsLedgerView({
  onIssueRefund,
  branchName,
  initialRecords,
  initialTotalRefundAmount = 0,
}: RefundsLedgerViewProps) {
  const hasMounted = useRef(false);
  const [records, setRecords] = useState<RefundCreditNoteRecord[]>(initialRecords || []);
  const [totalRefundAmount, setTotalRefundAmount] = useState<number>(initialTotalRefundAmount);
  const [isLoading, setIsLoading] = useState<boolean>(!initialRecords);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchRefunds = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await getRefundCreditNotesAction({
        searchQuery: searchQuery.trim() || undefined,
        limit: 100,
      });

      if (res.success && res.data) {
        setRecords(res.data.records);
        setTotalRefundAmount(res.data.totalRefundAmount);
      } else {
        setErrorMessage(res.error || 'فشل تحميل سجل المرتجعات والإشعارات الدائنة');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ في الاتصال بالخادم';
      setErrorMessage(msg);
      console.error('[RefundsLedgerView] Error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      if (initialRecords && initialRecords.length > 0) {
        return; // Initialized from Server Component
      }
    }
    fetchRefunds();
  }, [fetchRefunds, initialRecords]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── KPI Metric Cards Strip for Refunds ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl border border-rose-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-rose-700 uppercase">إجمالي مبالغ الاسترداد</div>
          <div className="text-xl sm:text-2xl font-black text-rose-600 font-mono">
            {totalRefundAmount.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">إجمالي المبالغ المعادة للمرضى</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-slate-600 uppercase">عدد إشعارات الدائن</div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
            {records.length}
          </div>
          <div className="text-[10px] text-slate-400">فواتير إرجاع معتمدة (Credit Notes)</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-emerald-700 uppercase">حالة قيود الإرجاع</div>
          <div className="text-base sm:text-lg font-bold text-emerald-600">
            مطابقة ومقيدة
          </div>
          <div className="text-[10px] text-slate-400">دفاتر الأستاذ العام ERPNext</div>
        </div>
      </div>

      {/* ── Main Refunds Table Card ── */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-rose-600" />
                <span>سجل المرتجعات والإشعارات الدائنة (Credit Notes)</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                تتبع فواتير الإرجاع واسترداد المبالغ الصادرة للمرضى عبر النظام {branchName ? `لفرع ${branchName}` : ''}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchRefunds}
                disabled={isLoading}
                className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 hover:text-slate-900 gap-1.5 text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>تحديث السجل</span>
              </Button>

              {onIssueRefund && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onIssueRefund}
                  variant="outline"
                  className="h-9 px-3.5 rounded-xl border-rose-300 text-rose-700 hover:bg-rose-50 gap-1.5 text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>إصدار إشعار دائن جديد</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-4 sm:px-6 pb-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="بحث برقم الإشعار الدائن أو الفاتورة الأصلية أو اسم العميل..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pr-9 h-10 rounded-xl border-slate-200 text-xs bg-slate-50/50 focus:bg-white"
            />
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/90 overflow-hidden bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">رقم الإشعار الدائن</th>
                    <th className="py-3 px-4">الفاتورة الأصلية المسترجعة</th>
                    <th className="py-3 px-4">المريض / العميل</th>
                    <th className="py-3 px-4">قيمة الإرجاع (المسترد)</th>
                    <th className="py-3 px-4">تاريخ الإرجاع</th>
                    <th className="py-3 px-4">سبب الاسترداد</th>
                    <th className="py-3 px-4">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-rose-600" />
                        <span>جاري تحميل سجل المرتجعات...</span>
                      </td>
                    </tr>
                  ) : records.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <RotateCcw className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <span>لا توجد إشعارات دائنة مسجلة</span>
                        <p className="text-[11px] text-slate-400 mt-1">لم يتم إصدار أي فواتير إرجاع أو إشعارات استرداد مبالغ بعد.</p>
                      </td>
                    </tr>
                  ) : (
                    records.map((record) => (
                      <tr key={record.name} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {record.name}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          {record.return_against ? (
                            <span className="flex items-center gap-1 font-semibold text-slate-700">
                              <ArrowRight className="w-3 h-3 text-slate-400" />
                              {record.return_against}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {record.patient_name || record.customer_name || record.customer}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-rose-600 text-sm">
                          {Number(record.grand_total || 0).toLocaleString()}{' '}
                          <span className="text-[10px] font-sans text-slate-500">
                            {record.currency || 'EGP'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {formatDateDDMMYYYY(record.posting_date)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={record.remarks || undefined}>
                          {record.remarks || 'استرداد قيمة خدمة/جلسة'}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant="outline"
                            className="border-rose-200 text-rose-700 bg-rose-50 text-[10px] font-semibold"
                          >
                            إشعار دائن معتمد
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
