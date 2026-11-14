'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Wallet,
  Search,
  Filter,
  PlusCircle,
  RefreshCw,
  Printer,
  CreditCard,
  Building2,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { getPaymentEntriesAction } from '@/actions/financial';
import type { PaymentEntryRecord } from '@/modules/admin/financial-types';

export interface PaymentsLedgerViewProps {
  onRecordPayment?: () => void;
  branchName?: string;
  initialEntries?: PaymentEntryRecord[];
  initialTotalAmount?: number;
  initialCashTotal?: number;
  initialCardTotal?: number;
  initialTransferTotal?: number;
}

export function PaymentsLedgerView({
  onRecordPayment,
  branchName,
  initialEntries,
  initialTotalAmount = 0,
  initialCashTotal = 0,
  initialCardTotal = 0,
  initialTransferTotal = 0,
}: PaymentsLedgerViewProps) {
  const hasMounted = useRef(false);
  const [entries, setEntries] = useState<PaymentEntryRecord[]>(initialEntries || []);
  const [totalAmount, setTotalAmount] = useState<number>(initialTotalAmount);
  const [cashTotal, setCashTotal] = useState<number>(initialCashTotal);
  const [cardTotal, setCardTotal] = useState<number>(initialCardTotal);
  const [transferTotal, setTransferTotal] = useState<number>(initialTransferTotal);

  const [isLoading, setIsLoading] = useState<boolean>(!initialEntries);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [modeFilter, setModeFilter] = useState<string>('All');

  const fetchPayments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await getPaymentEntriesAction({
        modeOfPayment: modeFilter === 'All' ? undefined : modeFilter,
        searchQuery: searchQuery.trim() || undefined,
        limit: 100,
      });

      if (res.success && res.data) {
        setEntries(res.data.entries);
        setTotalAmount(res.data.totalAmount);
        setCashTotal(res.data.cashTotal);
        setCardTotal(res.data.cardTotal);
        setTransferTotal(res.data.transferTotal);
      } else {
        setErrorMessage(res.error || 'فشل تحميل سجل سندات القبض');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ في الاتصال بالخادم';
      setErrorMessage(msg);
      console.error('[PaymentsLedgerView] Error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [modeFilter, searchQuery]);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      if (initialEntries && initialEntries.length > 0) {
        return; // Already initialized from Server Component
      }
    }
    fetchPayments();
  }, [fetchPayments, initialEntries]);

  const getModeBadge = (mode?: string) => {
    const m = (mode || '').toLowerCase();
    if (m.includes('cash') || m.includes('نقد')) {
      return (
        <Badge variant="outline" className="border-emerald-300 text-emerald-800 bg-emerald-50 text-[11px] font-semibold">
          نقداً
        </Badge>
      );
    }
    if (m.includes('card') || m.includes('visa') || m.includes('credit') || m.includes('بطاق')) {
      return (
        <Badge variant="outline" className="border-blue-300 text-blue-800 bg-blue-50 text-[11px] font-semibold">
          بطاقة / POS
        </Badge>
      );
    }
    if (m.includes('transfer') || m.includes('insta') || m.includes('تحويل') || m.includes('vodafone')) {
      return (
        <Badge variant="outline" className="border-purple-300 text-purple-800 bg-purple-50 text-[11px] font-semibold">
          تحويل / إنستاباي
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="border-slate-300 text-slate-700 bg-slate-50 text-[11px]">
        {mode || 'أخرى'}
      </Badge>
    );
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── KPI Metric Cards Strip for Payments Ledger ── */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl border border-emerald-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-emerald-700 uppercase">إجمالي المقبوضات المعروضة</div>
          <div className="text-xl sm:text-2xl font-black text-emerald-600 font-mono">
            {totalAmount.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">{entries.length} سند قبض مسجل</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-slate-600 uppercase">نقد بالخزينة (Cash)</div>
          <div className="text-xl sm:text-2xl font-black text-slate-800 font-mono">
            {cashTotal.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">متحصلات الدرج</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-blue-600 uppercase">بطاقات وفيزا (Card)</div>
          <div className="text-xl sm:text-2xl font-black text-blue-600 font-mono">
            {cardTotal.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">حسابات نقاط البيع (POS)</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-purple-600 uppercase">تحويلات بنكية وإنستاباي</div>
          <div className="text-xl sm:text-2xl font-black text-purple-600 font-mono">
            {transferTotal.toLocaleString()} <span className="text-xs font-sans text-slate-500">EGP</span>
          </div>
          <div className="text-[10px] text-slate-400">حسابات التحويل المباشر</div>
        </div>
      </div>

      {/* ── Filters & Search Bar ── */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-600" />
                <span>سجل المقبوضات وسندات القبض (Payment Entries)</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                حركات التحصيل الفعلية المسجلة على الخزينة وحسابات البنك {branchName ? `لفرع ${branchName}` : ''}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchPayments}
                disabled={isLoading}
                className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 hover:text-slate-900 gap-1.5 text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>تحديث السجل</span>
              </Button>

              {onRecordPayment && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onRecordPayment}
                  className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs font-bold shadow-xs cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>سند قبض جديد</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-4 sm:px-6 pb-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="بحث برقم السند، أو اسم المريض، أو المرجع..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-9 h-10 rounded-xl border-slate-200 text-xs bg-slate-50/50 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
              {(['All', 'Cash', 'Credit Card', 'Bank Transfer'] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  variant={modeFilter === mode ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setModeFilter(mode)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-medium transition ${
                    modeFilter === mode
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'border-slate-200 text-slate-600 hover:text-slate-900 bg-white'
                  }`}
                >
                  {mode === 'All' && 'الكل'}
                  {mode === 'Cash' && 'نقداً'}
                  {mode === 'Credit Card' && 'فيزا / بطاقة'}
                  {mode === 'Bank Transfer' && 'تحويل بنكي'}
                </Button>
              ))}
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Table */}
          <div className="rounded-2xl border border-slate-200/90 overflow-hidden bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-3 px-4">رقم السند</th>
                    <th className="py-3 px-4">المريض / العميل</th>
                    <th className="py-3 px-4">طريقة الدفع</th>
                    <th className="py-3 px-4">المبلغ المستلم</th>
                    <th className="py-3 px-4">تاريخ السند</th>
                    <th className="py-3 px-4">الحالة والترحيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                        <span>جاري تحميل سجل سندات القبض...</span>
                      </td>
                    </tr>
                  ) : entries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        <Wallet className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <span>لا توجد سندات قبض مسجلة مطابقة للبحث</span>
                      </td>
                    </tr>
                  ) : (
                    entries.map((entry) => (
                      <tr key={entry.name} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {entry.name}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {entry.party_name || entry.party || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          {getModeBadge(entry.mode_of_payment)}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-600 text-sm">
                          {Number(entry.received_amount || entry.paid_amount || 0).toLocaleString()}{' '}
                          <span className="text-[10px] font-sans text-slate-500">EGP</span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {formatDateDDMMYYYY(entry.posting_date)}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${
                              entry.docstatus === 1
                                ? 'border-emerald-200 text-emerald-700 bg-emerald-50'
                                : 'border-amber-200 text-amber-700 bg-amber-50'
                            }`}
                          >
                            {entry.docstatus === 1 ? 'مرحل ومعتمد' : 'مسودة'}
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
