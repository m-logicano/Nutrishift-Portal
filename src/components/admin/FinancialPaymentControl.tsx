'use client';

import React, { useState, useEffect, useMemo, useTransition } from 'react';
import {
  Banknote,
  CreditCard,
  Smartphone,
  Send,
  Building2,
  ShieldCheck,
  Percent,
  Coins,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Receipt,
  Gift,
  Plus,
  Minus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type {
  AppointmentFinancialSnapshot,
  FinancialPaymentStatus,
  PaymentMode,
} from '@/modules/billing/types';
import { collectAppointmentPaymentAction } from '@/actions/admin';

export interface FinancialPaymentControlProps {
  mode: 'creation' | 'collection';
  serviceFeeGross: number;
  initialSnapshot?: Partial<AppointmentFinancialSnapshot>;
  // For 'creation' mode:
  onChange?: (snapshot: AppointmentFinancialSnapshot) => void;
  // For 'collection' mode:
  appointmentId?: string;
  patientId?: string;
  patientName?: string;
  onPaymentSuccess?: (receipt: AppointmentFinancialSnapshot) => void;
  onCancel?: () => void;
  compact?: boolean;
}

const PAYMENT_MODES: Array<{
  id: PaymentMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}> = [
  { id: 'Cash', label: 'نقدي (كاش)', icon: Banknote, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { id: 'Card', label: 'فيزا / POS', icon: CreditCard, color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { id: 'InstaPay', label: 'إنستاباي', icon: Send, color: 'text-purple-700 bg-purple-50 border-purple-200' },
  { id: 'Vodafone Cash', label: 'فودافون كاش', icon: Smartphone, color: 'text-rose-700 bg-rose-50 border-rose-200' },
  { id: 'Bank Transfer', label: 'تحويل بنكي', icon: Building2, color: 'text-amber-700 bg-amber-50 border-amber-200' },
  { id: 'Insurance', label: 'تأمين طبي', icon: ShieldCheck, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
];

export function FinancialPaymentControl({
  mode,
  serviceFeeGross,
  initialSnapshot,
  onChange,
  appointmentId,
  patientId,
  patientName,
  onPaymentSuccess,
  onCancel,
  compact = false,
}: FinancialPaymentControlProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Discount states
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'fixed'>(
    initialSnapshot?.discountType || 'none'
  );
  const [discountValue, setDiscountValue] = useState<number>(
    initialSnapshot?.discountValue || 0
  );

  // Payment states
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    initialSnapshot?.paymentMode || 'Cash'
  );
  const [referenceNo, setReferenceNo] = useState<string>(
    initialSnapshot?.referenceNo || ''
  );
  const [paymentOption, setPaymentOption] = useState<'immediate' | 'later' | 'free' | 'insurance'>(
    initialSnapshot?.paymentStatus === 'Free'
      ? 'free'
      : initialSnapshot?.paymentStatus === 'Unpaid'
      ? 'later'
      : initialSnapshot?.paymentStatus === 'Insurance'
      ? 'insurance'
      : 'immediate'
  );

  // Insurance subform
  const [insuranceCompany, setInsuranceCompany] = useState<string>(
    initialSnapshot?.insuranceCompany || ''
  );
  const [insurancePolicyNo, setInsurancePolicyNo] = useState<string>(
    initialSnapshot?.insurancePolicyNo || ''
  );
  const [copayAmount, setCopayAmount] = useState<number>(
    initialSnapshot?.copayAmount || 0
  );

  // Collection-specific paid amount state
  const gross = Math.max(0, serviceFeeGross || 0);

  const discountAmount = useMemo(() => {
    if (discountType === 'percent') {
      const pct = Math.min(100, Math.max(0, discountValue));
      return Math.round((gross * pct) / 100);
    }
    if (discountType === 'fixed') {
      return Math.min(gross, Math.max(0, discountValue));
    }
    return 0;
  }, [gross, discountType, discountValue]);

  const netAmount = Math.max(0, gross - discountAmount);

  const isCustomEditedRef = React.useRef(false);
  const prevNetRef = React.useRef(netAmount);

  // Amount paid input state - prefilled with service net amount
  const [customPaidAmount, setCustomPaidAmount] = useState<number>(() => {
    if (initialSnapshot?.paidAmount !== undefined && initialSnapshot.paidAmount > 0) {
      isCustomEditedRef.current = true;
      return initialSnapshot.paidAmount;
    }
    if (mode === 'collection') {
      const prevPaid = initialSnapshot?.paidAmount || 0;
      return Math.max(0, netAmount - prevPaid);
    }
    return netAmount;
  });

  // Keep paid amount prefilled with service amount when service fee or discount changes
  useEffect(() => {
    if (mode === 'creation') {
      if (!isCustomEditedRef.current || customPaidAmount === 0 || customPaidAmount === prevNetRef.current) {
        if (paymentOption === 'immediate') {
          setCustomPaidAmount(netAmount);
        }
      }
    } else if (mode === 'collection') {
      const prevPaid = initialSnapshot?.paidAmount || 0;
      const expectedBalance = Math.max(0, netAmount - prevPaid);
      if (!isCustomEditedRef.current || customPaidAmount === 0 || customPaidAmount === prevNetRef.current) {
        setCustomPaidAmount(expectedBalance);
      }
    }
    prevNetRef.current = netAmount;
  }, [netAmount, mode, paymentOption, initialSnapshot?.paidAmount]);

  // Effective paid amount based on option in creation mode
  const effectivePaidAmount = useMemo(() => {
    if (mode === 'collection') {
      return customPaidAmount;
    }
    if (paymentOption === 'later') return 0;
    if (paymentOption === 'free') return 0;
    if (paymentOption === 'insurance') return copayAmount;
    return customPaidAmount;
  }, [mode, paymentOption, copayAmount, customPaidAmount]);

  const remainingBalance = Math.max(0, netAmount - effectivePaidAmount);

  const calculatedStatus: FinancialPaymentStatus = useMemo(() => {
    if (gross === 0 || netAmount === 0 || paymentOption === 'free') {
      return 'Free';
    }
    if (paymentOption === 'insurance' || paymentMode === 'Insurance') {
      return remainingBalance === 0 ? 'Paid' : 'Insurance';
    }
    if (effectivePaidAmount >= netAmount && netAmount > 0) {
      return 'Paid';
    }
    if (effectivePaidAmount > 0 && effectivePaidAmount < netAmount) {
      return 'Partially Paid';
    }
    return 'Unpaid';
  }, [gross, netAmount, paymentOption, paymentMode, effectivePaidAmount, remainingBalance]);

  // Snapshot compile & notify in creation mode
  useEffect(() => {
    if (mode === 'creation' && onChange) {
      const snapshot: AppointmentFinancialSnapshot = {
        serviceFeeGross: gross,
        discountType,
        discountValue,
        discountAmount,
        netAmount,
        paidAmount: effectivePaidAmount,
        remainingBalance,
        currency: 'EGP',
        paymentStatus: calculatedStatus,
        paymentMode: paymentOption === 'free' ? undefined : paymentMode,
        referenceNo: referenceNo.trim() || undefined,
        insuranceCompany: paymentMode === 'Insurance' ? insuranceCompany.trim() || undefined : undefined,
        insurancePolicyNo: paymentMode === 'Insurance' ? insurancePolicyNo.trim() || undefined : undefined,
        copayAmount: paymentMode === 'Insurance' ? copayAmount : undefined,
      };
      onChange(snapshot);
    }
  }, [
    mode,
    gross,
    discountType,
    discountValue,
    discountAmount,
    netAmount,
    effectivePaidAmount,
    remainingBalance,
    calculatedStatus,
    paymentMode,
    paymentOption,
    referenceNo,
    insuranceCompany,
    insurancePolicyNo,
    copayAmount,
    onChange,
  ]);

  // Handle immediate payment submit in collection mode
  const handleCollectionSubmit = () => {
    if (!appointmentId || !patientId) {
      setErrorMsg('معرّف الموعد أو المريض غير متوفر.');
      return;
    }

    if (customPaidAmount <= 0) {
      setErrorMsg('يجب إدخال مبلغ تحصيل أكبر من صفر.');
      return;
    }

    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await collectAppointmentPaymentAction({
          appointmentId,
          patientId,
          amount: customPaidAmount,
          paymentMode,
          referenceNumber: referenceNo.trim() || undefined,
          insuranceCompany: paymentMode === 'Insurance' ? insuranceCompany.trim() : undefined,
          insurancePolicyNo: paymentMode === 'Insurance' ? insurancePolicyNo.trim() : undefined,
          copayAmount: paymentMode === 'Insurance' ? copayAmount : undefined,
        });

        if (res.success && res.receipt) {
          onPaymentSuccess?.(res.receipt);
        } else {
          setErrorMsg(res.error || 'تعذر تسجيل عملية التحصيل في ERPNext.');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء معالجة السداد.');
      }
    });
  };

  return (
    <div
      className={cn(
        'rounded-xl border border-border/80 bg-card p-4 text-card-foreground shadow-xs transition-all',
        compact ? 'p-3 space-y-3' : 'space-y-4'
      )}
      dir="rtl"
    >
      {/* Header section with Fee & Status badges */}
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              {mode === 'collection' ? 'تحصيل رسوم الكشف والخدمات' : 'المعاملة المالية والتحصيل'}
            </h4>
            <p className="text-xs text-muted-foreground">
              {patientName ? `المريض: ${patientName}` : 'حساب الرسوم وطريقة الدفع وإصدار سند القبض'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn(
              'font-mono text-xs font-semibold px-2.5 py-0.5',
              calculatedStatus === 'Paid' && 'border-emerald-500 bg-emerald-50 text-emerald-800',
              calculatedStatus === 'Partially Paid' && 'border-blue-500 bg-blue-50 text-blue-800',
              calculatedStatus === 'Unpaid' && 'border-amber-500 bg-amber-50 text-amber-800',
              calculatedStatus === 'Insurance' && 'border-indigo-500 bg-indigo-50 text-indigo-800',
              calculatedStatus === 'Free' && 'border-purple-500 bg-purple-50 text-purple-800'
            )}
          >
            {calculatedStatus === 'Paid' && 'مدفوع بالكامل'}
            {calculatedStatus === 'Partially Paid' && 'مدفوع جزئياً'}
            {calculatedStatus === 'Unpaid' && 'غير مدفوع (مستحق)'}
            {calculatedStatus === 'Insurance' && 'تأمين طبي'}
            {calculatedStatus === 'Free' && 'مجاني (إعادة)'}
          </Badge>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-2.5 text-xs font-medium text-rose-800 border border-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Pricing & Discount Controls */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 bg-muted/30 p-3 rounded-lg border border-border/50 text-center">
        <div>
          <span className="block text-xs text-muted-foreground mb-0.5">الرسوم الإجمالية</span>
          <span className="font-mono text-base font-bold text-foreground">{gross} ج.م</span>
        </div>

        <div>
          <span className="block text-xs text-muted-foreground mb-0.5">الخصم المطبق</span>
          <span className="font-mono text-base font-semibold text-rose-600">
            {discountAmount > 0 ? `-${discountAmount}` : '0'} ج.م
          </span>
        </div>

        <div>
          <span className="block text-xs text-muted-foreground mb-0.5">المبلغ الصافي</span>
          <span className="font-mono text-base font-bold text-emerald-700">{netAmount} ج.م</span>
        </div>

        <div>
          <span className="block text-xs text-muted-foreground mb-0.5">المتبقي المطلوب</span>
          <span
            className={cn(
              'font-mono text-base font-bold',
              remainingBalance > 0 ? 'text-amber-700' : 'text-muted-foreground'
            )}
          >
            {remainingBalance} ج.م
          </span>
        </div>
      </div>

      {/* Discount Configuration (Active in creation mode or before payment) */}
      {mode === 'creation' && (
        <div className="space-y-2 border-t border-border/50 pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">تطبيق خصم أو منحة:</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setDiscountType('none');
                  setDiscountValue(0);
                }}
                className={cn(
                  'px-2 py-0.5 text-xs rounded border transition-colors',
                  discountType === 'none' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'
                )}
              >
                بدون خصم
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('percent')}
                className={cn(
                  'px-2 py-0.5 text-xs rounded border transition-colors flex items-center gap-1',
                  discountType === 'percent' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'
                )}
              >
                <Percent className="h-3 w-3" /> نسبة مئوية %
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('fixed')}
                className={cn(
                  'px-2 py-0.5 text-xs rounded border transition-colors flex items-center gap-1',
                  discountType === 'fixed' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'
                )}
              >
                <Coins className="h-3 w-3" /> مبلغ ثابت
              </button>
            </div>
          </div>

          {discountType !== 'none' && (
            <div className="flex items-center gap-2 pt-1">
              <Input
                type="number"
                min={0}
                max={discountType === 'percent' ? 100 : gross}
                value={discountValue || ''}
                onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                placeholder={discountType === 'percent' ? 'أدخل النسبة (مثال: 10)' : 'أدخل المبلغ (مثال: 50)'}
                className="h-8 text-xs font-mono"
                aria-label="قيمة الخصم"
              />
              <span className="text-xs text-muted-foreground shrink-0">
                {discountType === 'percent' ? '%' : 'ج.م'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Creation Mode: Payment Timing Decision */}
      {mode === 'creation' && (
        <div className="space-y-2 border-t border-border/50 pt-3">
          <label className="text-xs font-medium text-foreground block">توقيت التحصيل وحالة السداد:</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setPaymentOption('immediate');
                isCustomEditedRef.current = false;
                setCustomPaidAmount(netAmount);
              }}
              className={cn(
                'flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium transition-all text-center gap-1',
                paymentOption === 'immediate'
                  ? 'border-emerald-500 bg-emerald-50/70 text-emerald-800 ring-1 ring-emerald-500'
                  : 'border-border/70 hover:bg-muted/50 text-foreground'
              )}
            >
              <Coins className="h-4 w-4 text-emerald-600" />
              <span>سداد فوري الآن</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaymentOption('later');
                isCustomEditedRef.current = false;
              }}
              className={cn(
                'flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium transition-all text-center gap-1',
                paymentOption === 'later'
                  ? 'border-amber-500 bg-amber-50/70 text-amber-800 ring-1 ring-amber-500'
                  : 'border-border/70 hover:bg-muted/50 text-foreground'
              )}
            >
              <Receipt className="h-4 w-4 text-amber-600" />
              <span>تحصيل لاحقاً (مكتب)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaymentOption('insurance');
                setPaymentMode('Insurance');
                isCustomEditedRef.current = false;
              }}
              className={cn(
                'flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium transition-all text-center gap-1',
                paymentOption === 'insurance'
                  ? 'border-indigo-500 bg-indigo-50/70 text-indigo-800 ring-1 ring-indigo-500'
                  : 'border-border/70 hover:bg-muted/50 text-foreground'
              )}
            >
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              <span>تأمين صحي</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaymentOption('free');
                isCustomEditedRef.current = false;
              }}
              className={cn(
                'flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium transition-all text-center gap-1',
                paymentOption === 'free'
                  ? 'border-purple-500 bg-purple-50/70 text-purple-800 ring-1 ring-purple-500'
                  : 'border-border/70 hover:bg-muted/50 text-foreground'
              )}
            >
              <Gift className="h-4 w-4 text-purple-600" />
              <span>مجاني (إعادة كشف)</span>
            </button>
          </div>
        </div>
      )}

      {/* Payment Mode Selector (when paying immediately or in collection mode) */}
      {(mode === 'collection' || paymentOption === 'immediate' || paymentOption === 'insurance') && (
        <div className="space-y-3 border-t border-border/50 pt-3">
          <label className="text-xs font-medium text-foreground block">طريقة الدفع:</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PAYMENT_MODES.map((item) => {
              const Icon = item.icon;
              const isSelected = paymentMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPaymentMode(item.id)}
                  className={cn(
                    'flex items-center gap-2 p-2 rounded-lg border text-xs font-medium transition-all',
                    isSelected
                      ? cn(item.color, 'ring-1 ring-primary')
                      : 'border-border/70 hover:bg-muted/50 text-foreground'
                  )}
                  aria-label={item.label}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Conditional Insurance Subsection */}
          {paymentMode === 'Insurance' && (
            <div className="bg-indigo-50/50 p-3 rounded-lg border border-indigo-100 space-y-2 mt-2">
              <span className="text-xs font-semibold text-indigo-900 block flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-indigo-700" />
                بيانات التغطية والمطالبة التأمينية:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">شركة التأمين</label>
                  <Input
                    value={insuranceCompany}
                    onChange={(e) => setInsuranceCompany(e.target.value)}
                    placeholder="مثال: بوبا، أكسيا، ميدنت"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">رقم البوليصة / الكارت</label>
                  <Input
                    value={insurancePolicyNo}
                    onChange={(e) => setInsurancePolicyNo(e.target.value)}
                    placeholder="رقم الكارت"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">نسبة التحمل (كوباي ج.م)</label>
                  <Input
                    type="number"
                    min={0}
                    value={copayAmount || ''}
                    onChange={(e) => setCopayAmount(Number(e.target.value) || 0)}
                    placeholder="المبلغ المسدد نقداً"
                    className="h-8 text-xs bg-white font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Payment Amount & Reference input */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground block">
                  {mode === 'collection' ? 'المبلغ المستلم للتحصيل (ج.م)*' : 'المبلغ المدفوع الآن (ج.م)'}
                </label>
                {netAmount > 0 && (
                  <span className="text-[11px] text-emerald-700 font-semibold font-mono">
                    (قيمة الخدمة: {netAmount} ج.م)
                  </span>
                )}
              </div>

              {/* Stepper Input Group */}
              <div className="flex items-center gap-1.5" dir="ltr">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg border-slate-300"
                  onClick={() => {
                    isCustomEditedRef.current = true;
                    setCustomPaidAmount((prev) => {
                      const step = 50;
                      const remainder = prev % step;
                      if (remainder !== 0) {
                        return Math.max(0, prev - remainder);
                      }
                      return Math.max(0, prev - step);
                    });
                  }}
                  disabled={customPaidAmount <= 0}
                  title="إنقاص 50 ج.م"
                  aria-label="إنقاص المبلغ 50 ج.م"
                >
                  <Minus className="h-4 w-4" />
                </Button>

                <div className="relative flex-1">
                  <Input
                    type="number"
                    min={0}
                    max={netAmount > 0 ? netAmount : undefined}
                    step={10}
                    value={customPaidAmount}
                    onChange={(e) => {
                      isCustomEditedRef.current = true;
                      const val = Number(e.target.value);
                      setCustomPaidAmount(isNaN(val) ? 0 : Math.max(0, val));
                    }}
                    placeholder="0"
                    className="h-9 font-mono text-center text-sm font-bold bg-white text-slate-900 border-slate-300 pr-9 pl-4"
                    aria-label="المبلغ المدفوع"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 font-sans pointer-events-none select-none">
                    ج.م
                  </span>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg border-slate-300"
                  onClick={() => {
                    isCustomEditedRef.current = true;
                    setCustomPaidAmount((prev) => {
                      const step = 50;
                      const remainder = prev % step;
                      const next = remainder !== 0 ? prev + (step - remainder) : prev + step;
                      return netAmount > 0 ? Math.min(netAmount, next) : next;
                    });
                  }}
                  disabled={netAmount > 0 && customPaidAmount >= netAmount}
                  title="زيادة 50 ج.م"
                  aria-label="زيادة المبلغ 50 ج.م"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center gap-1.5 pt-0.5 flex-wrap" dir="rtl">
                <button
                  type="button"
                  onClick={() => {
                    isCustomEditedRef.current = false;
                    setCustomPaidAmount(netAmount);
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all',
                    customPaidAmount === netAmount && netAmount > 0
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 ring-1 ring-emerald-400'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200'
                  )}
                >
                  كامل المبلغ ({netAmount} ج.م)
                </button>
                {netAmount > 100 && (
                  <button
                    type="button"
                    onClick={() => {
                      isCustomEditedRef.current = true;
                      setCustomPaidAmount(Math.round(netAmount / 2));
                    }}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all',
                      customPaidAmount === Math.round(netAmount / 2)
                        ? 'bg-blue-100 text-blue-800 border-blue-300 ring-1 ring-blue-400'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200'
                    )}
                  >
                    النصف ({Math.round(netAmount / 2)} ج.م)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    isCustomEditedRef.current = true;
                    setCustomPaidAmount(0);
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all',
                    customPaidAmount === 0
                      ? 'bg-amber-100 text-amber-800 border-amber-300 ring-1 ring-amber-400'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200'
                  )}
                >
                  تصفير (0 ج.م)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground block">
                رقم الإيصال / مرجع العملية (اختياري)
              </label>
              <Input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="رقم إيصال POS أو كود إنستاباي"
                className="h-9 text-xs bg-white text-slate-900 border-slate-300"
                aria-label="رقم الإيصال"
              />
              <span className="text-[11px] text-muted-foreground block">
                تأكيد كود تحويل المحفظة أو إيصال الفيزا للتدقيق
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Collection Mode Actions */}
      {mode === 'collection' && (
        <div className="flex items-center justify-end gap-2 border-t border-border/50 pt-3">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={isPending}
              className="text-xs"
            >
              إلغاء
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={handleCollectionSubmit}
            disabled={isPending || customPaidAmount <= 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
          >
            {isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>جاري تسجيل التحصيل في ERPNext...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>تأكيد استلام {customPaidAmount} ج.م</span>
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
