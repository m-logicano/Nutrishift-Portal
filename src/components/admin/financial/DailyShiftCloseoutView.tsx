'use client';

import React, { useState } from 'react';
import {
  Wallet,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Loader2,
  FileText,
  Calendar,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { closeDailyShiftAction } from '@/actions/admin';
import { formatTime12h } from '@/lib/formatters/time';
import type { ShiftCloseoutSummary } from '@/modules/admin/financial-types';

interface Props {
  summary: ShiftCloseoutSummary;
  staffName?: string;
  onCloseoutSuccess: () => void;
}

export function DailyShiftCloseoutView({
  summary,
  staffName = 'أمين الخزينة',
  onCloseoutSuccess,
}: Props) {
  const [actualCash, setActualCash] = useState<string>(
    summary.actualCountedCash !== undefined ? String(summary.actualCountedCash) : ''
  );
  const [notes, setNotes] = useState<string>(summary.notes || '');
  const [shiftPeriod, setShiftPeriod] = useState<'morning' | 'evening' | 'full-day'>(
    summary.shiftPeriod || 'full-day'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const numCountedCash = parseFloat(actualCash);
  const discrepancy = !isNaN(numCountedCash)
    ? Math.round((numCountedCash - summary.expectedCash) * 100) / 100
    : null;

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(numCountedCash)) {
      setErrorMessage('يرجى إدخال مبلغ النقدية الفعلي المحصى بالدرج.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await closeDailyShiftAction({
        date: summary.date,
        branch: summary.branchName,
        shiftPeriod,
        actualCountedCash: numCountedCash,
        notes: notes.trim() || undefined,
      });

      if (res.success) {
        setSuccessMessage('تم اعتماد وإغلاق الوردية بنجاح وحفظ السجل المالي.');
        onCloseoutSuccess();
      } else {
        setErrorMessage(res.error || 'فشل في إغلاق الوردية.');
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء إغلاق الوردية.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── Status Banner if Closed ── */}
      {summary.isClosed && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-emerald-900">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="text-sm font-bold">تم إغلاق واعتماد هذه الوردية بنجاح</div>
              <div className="text-xs text-emerald-700 mt-0.5">
                أغلقت بواسطة: {summary.closedBy || staffName} في{' '}
                {summary.closedAt ? formatTime12h(summary.closedAt, { locale: 'ar' }) : ''}
              </div>
            </div>
          </div>
          <Badge variant="default" className="bg-emerald-600 text-white text-xs">
            معتمدة ومقفلة
          </Badge>
        </div>
      )}

      {/* ── Drawer Expected Balances Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Expected Cash in Drawer */}
        <Card className="border-emerald-200 bg-emerald-50/40 shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
              <span>النقدية المتوقعة بالدرج</span>
              <Banknote className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-950 font-mono">
              {summary.expectedCash} ج.م
            </div>
            <p className="text-[11px] text-emerald-700">مجموع المقبوضات النقدية المسجلة</p>
          </CardContent>
        </Card>

        {/* Card / POS Total */}
        <Card className="border-teal-200 bg-teal-50/40 shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-teal-800 font-semibold">
              <span>إجمالي نقاط البيع والبطاقات</span>
              <CreditCard className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl font-black text-teal-950 font-mono">
              {summary.expectedCard} ج.م
            </div>
            <p className="text-[11px] text-teal-700">مدفوعات ماكينة الفيزا / POS</p>
          </CardContent>
        </Card>

        {/* Transfers & InstaPay */}
        <Card className="border-cyan-200 bg-cyan-50/40 shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-cyan-800 font-semibold">
              <span>المحافظ والتحويلات</span>
              <ArrowRightLeft className="w-4 h-4 text-cyan-600" />
            </div>
            <div className="text-2xl font-black text-cyan-950 font-mono">
              {summary.expectedTransfer} ج.م
            </div>
            <p className="text-[11px] text-cyan-700">إنستاباي وفودافون كاش</p>
          </CardContent>
        </Card>

        {/* Net Total Collected */}
        <Card className="border-purple-200 bg-purple-50/40 shadow-2xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-purple-800 font-semibold">
              <span>صافي المقبوضات الكلي</span>
              <Wallet className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-black text-purple-950 font-mono">
              {summary.netTotal} ج.م
            </div>
            <p className="text-[11px] text-purple-700">
              بعد خصم المرتجعات ({summary.refundsTotal} ج.م)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ── Cash Reconciliation & Closeout Form ── */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                مطابقة النقدية بالدرج وإغلاق الوردية
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                تأكيد النقدية الفعلية المحصاة في درج الاستقبال لمقارنتها بالرصيد المسجل في النظام
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>تاريخ الوردية: {formatDateDDMMYYYY(summary.date)}</span>
          </div>
        </CardHeader>

        <CardContent className="p-5">
          <form onSubmit={handleCloseShift} className="space-y-5">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {errorMessage}
              </div>
            )}
            {successMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                {successMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Shift Period Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">فترة الوردية</label>
                <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
                  {(['morning', 'evening', 'full-day'] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      disabled={summary.isClosed}
                      onClick={() => setShiftPeriod(period)}
                      className={`flex-1 py-1.5 rounded-lg transition-all ${
                        shiftPeriod === period
                          ? 'bg-white text-slate-900 shadow-2xs font-bold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {period === 'morning' ? 'صباحية' : period === 'evening' ? 'مسائية' : 'يوم كامل'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Physical Cash Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  النقدية الفعلية المحصاة في الدرج (ج.م) *
                </label>
                <Input
                  type="number"
                  step="any"
                  required
                  disabled={summary.isClosed}
                  value={actualCash}
                  onChange={(e) => setActualCash(e.target.value)}
                  placeholder="0.00"
                  className="font-mono font-bold text-base h-10 border-slate-300"
                />
              </div>

              {/* Discrepancy Indicator Box */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">نتيجة المطابقة والفرق</label>
                <div
                  className={`h-10 px-3.5 rounded-xl border flex items-center justify-between text-xs font-bold font-mono ${
                    discrepancy === null
                      ? 'bg-slate-50 border-slate-200 text-slate-400'
                      : discrepancy === 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : discrepancy > 0
                      ? 'bg-cyan-50 border-cyan-300 text-cyan-800'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                  }`}
                >
                  <span>
                    {discrepancy === null
                      ? 'في انتظار الحصر'
                      : discrepancy === 0
                      ? 'مطابقة تامة ومثالية'
                      : discrepancy > 0
                      ? `فائض في الدرج (+${discrepancy} ج.م)`
                      : `عجز في النقدية (${discrepancy} ج.م)`}
                  </span>
                  {discrepancy === 0 && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  {discrepancy !== null && discrepancy !== 0 && (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                ملاحظات تقفيل الوردية والتسليم
              </label>
              <Input
                type="text"
                disabled={summary.isClosed}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي ملاحظات حول فروقات النقدية أو تسليم الشيفت للزميل"
                className="text-xs h-9"
              />
            </div>

            {!summary.isClosed && (
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="text-xs font-bold h-10 px-6 bg-slate-900 hover:bg-slate-800 text-white gap-2 shadow-xs"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري اعتماد الوردية...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>اعتماد وإغلاق الوردية الحالية</span>
                    </>
                  )}
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* ── Shift Transactions Detail Table ── */}
      <Card className="border-slate-200/90 shadow-2xs overflow-hidden">
        <CardHeader className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-600" />
            <CardTitle className="text-sm font-bold text-slate-800">
              سجل المقبوضات المحصلة خلال هذه الوردية ({summary.transactions.length})
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-[11px] font-mono">
            {summary.transactions.length} قيود سداد
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {summary.transactions.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              لم تسجل أي مقبوضات أو مدفوعات في هذا التاريخ حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75 text-[11px] font-bold text-slate-600">
                    <TableHead className="text-right py-2.5 pr-4">رقم القيد</TableHead>
                    <TableHead className="text-right py-2.5">المريض / العميل</TableHead>
                    <TableHead className="text-right py-2.5">طريقة الدفع</TableHead>
                    <TableHead className="text-right py-2.5">المرجع / الإيصال</TableHead>
                    <TableHead className="text-right py-2.5 pl-4">المبلغ المسدد</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 text-xs font-sans">
                  {summary.transactions.map((t) => (
                    <TableRow key={t.name} className="hover:bg-slate-50/80">
                      <TableCell className="py-2.5 pr-4 font-mono font-bold text-slate-800">
                        {t.name}
                      </TableCell>
                      <TableCell className="py-2.5">
                        {t.party_name || t.party}
                      </TableCell>
                      <TableCell className="py-2.5 font-semibold text-slate-700">
                        {t.mode_of_payment}
                      </TableCell>
                      <TableCell className="py-2.5 font-mono text-[11px] text-slate-500">
                        {t.reference_no || '—'}
                      </TableCell>
                      <TableCell className="py-2.5 pl-4 font-mono font-bold text-emerald-700">
                        {t.paid_amount || t.received_amount} ج.م
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
