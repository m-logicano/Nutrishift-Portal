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
  ChevronDown,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ServiceBadge } from '@/components/ui/service-badge';
import { AppointmentPatientTrigger } from './appointments/AppointmentPatientTrigger';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import { cn } from '@/lib/utils';
import type {
  AppointmentFinancialSnapshot,
  FinancialPaymentStatus,
  PaymentMode,
} from '@/modules/billing/types';
import { collectAppointmentPaymentAction } from '@/actions/admin';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { getFormFieldsCopy } from '@/copy/forms';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import type { AppliedDiscountSummary } from '@/modules/catalog/domain/discount.types';
import {
  getInsurancePayorOptions,
  getInsurancePlanOptions,
} from '@/lib/insurance/system-insurances';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { isArabicLocale } from '@/lib/formatters/time';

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
  serviceName?: string;
  practitionerName?: string;
  onPaymentSuccess?: (receipt: AppointmentFinancialSnapshot) => void;
  onCancel?: () => void;
  compact?: boolean;
  /** Optional server-resolved automatic promo already subtracted from serviceFeeGross */
  appliedPromoDiscount?: AppliedDiscountSummary | null;
}

export interface PaymentPresetOption {
  id: 'full' | 'p75' | 'p50' | 'p25' | 'zero';
  label: string;
  fraction: number;
  calculateAmount: (netAmount: number) => number;
}

export function resolveCollectionModalHeaderStatus(params: {
  netAmount: number;
  previouslyPaid: number;
  persistedStatus?: FinancialPaymentStatus;
  persistedPaymentMode?: PaymentMode;
}): FinancialPaymentStatus {
  const { netAmount, previouslyPaid, persistedStatus, persistedPaymentMode } = params;
  if (netAmount <= 0 || persistedStatus === 'Free') return 'Free';
  if (previouslyPaid >= netAmount || persistedStatus === 'Paid') return 'Paid';
  if (persistedStatus === 'Insurance' || persistedPaymentMode === 'Insurance') {
    return 'Insurance';
  }
  if (previouslyPaid > 0 || persistedStatus === 'Partially Paid') {
    return 'Partially Paid';
  }
  return 'Unpaid';
}

/**
 * Resolves effective discount and net payable amounts, honoring persisted
 * snapshot totals in collection mode when discountType/discountValue are omitted.
 */
export function resolveCollectionAmounts(params: {
  mode: 'creation' | 'collection';
  gross: number;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  initialDiscountAmount?: number;
  initialNetAmount?: number;
}): { discountAmount: number; netAmount: number } {
  const gross = Math.max(0, params.gross || 0);
  if (params.discountType === 'percent') {
    const pct = Math.min(100, Math.max(0, params.discountValue));
    const discountAmount = Math.round((gross * pct) / 100);
    return { discountAmount, netAmount: Math.max(0, gross - discountAmount) };
  }
  if (params.discountType === 'fixed') {
    const discountAmount = Math.min(gross, Math.max(0, params.discountValue));
    return { discountAmount, netAmount: Math.max(0, gross - discountAmount) };
  }
  if (params.mode === 'collection') {
    if (params.initialNetAmount !== undefined && Number.isFinite(params.initialNetAmount)) {
      const netAmount = Math.max(0, params.initialNetAmount);
      const impliedDiscount = Math.max(0, gross - netAmount);
      const explicitDiscount =
        params.initialDiscountAmount !== undefined && Number.isFinite(params.initialDiscountAmount)
          ? Math.max(0, params.initialDiscountAmount)
          : 0;
      const discountAmount = Math.max(explicitDiscount, impliedDiscount);
      return { discountAmount, netAmount };
    }
    if (params.initialDiscountAmount !== undefined && params.initialDiscountAmount > 0) {
      const discountAmount = Math.min(gross, Math.max(0, params.initialDiscountAmount));
      return { discountAmount, netAmount: Math.max(0, gross - discountAmount) };
    }
  }
  return { discountAmount: 0, netAmount: gross };
}

export const PAYMENT_PRESET_OPTIONS: readonly PaymentPresetOption[] = [
  {
    id: 'full',
    label: 'كامل المبلغ',
    fraction: 1.0,
    calculateAmount: (net: number) => net,
  },
  {
    id: 'p75',
    label: '75%',
    fraction: 0.75,
    calculateAmount: (net: number) => Math.round(net * 0.75),
  },
  {
    id: 'p50',
    label: '50%',
    fraction: 0.5,
    calculateAmount: (net: number) => Math.round(net * 0.5),
  },
  {
    id: 'p25',
    label: '25%',
    fraction: 0.25,
    calculateAmount: (net: number) => Math.round(net * 0.25),
  },
  {
    id: 'zero',
    label: 'بدون سداد الآن',
    fraction: 0.0,
    calculateAmount: () => 0,
  },
];

const PAYMENT_MODES: Array<{
  id: PaymentMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  activeColor: string;
  iconActiveColor: string;
}> = [
  {
    id: 'Cash',
    label: 'نقدي (كاش)',
    icon: Banknote,
    color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    activeColor: 'bg-emerald-50 border-emerald-600 text-emerald-950',
    iconActiveColor: 'bg-emerald-600 text-white',
  },
  {
    id: 'Card',
    label: 'فيزا / POS',
    icon: CreditCard,
    color: 'text-blue-700 bg-blue-50 border-blue-200',
    activeColor: 'bg-blue-50 border-blue-600 text-blue-950',
    iconActiveColor: 'bg-blue-600 text-white',
  },
  {
    id: 'InstaPay',
    label: 'إنستاباي',
    icon: Send,
    color: 'text-purple-700 bg-purple-50 border-purple-200',
    activeColor: 'bg-purple-50 border-purple-600 text-purple-950',
    iconActiveColor: 'bg-purple-600 text-white',
  },
  {
    id: 'Vodafone Cash',
    label: 'فودافون كاش',
    icon: Smartphone,
    color: 'text-rose-700 bg-rose-50 border-rose-200',
    activeColor: 'bg-rose-50 border-rose-600 text-rose-950',
    iconActiveColor: 'bg-rose-600 text-white',
  },
  {
    id: 'Bank Transfer',
    label: 'تحويل بنكي',
    icon: Building2,
    color: 'text-amber-700 bg-amber-50 border-amber-200',
    activeColor: 'bg-amber-50 border-amber-600 text-amber-950',
    iconActiveColor: 'bg-amber-600 text-white',
  },
  {
    id: 'Insurance',
    label: 'تأمين طبي',
    icon: ShieldCheck,
    color: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    activeColor: 'bg-indigo-50 border-indigo-600 text-indigo-950',
    iconActiveColor: 'bg-indigo-600 text-white',
  },
];

export function FinancialPaymentControl({
  mode,
  serviceFeeGross,
  initialSnapshot,
  onChange,
  appointmentId,
  patientId,
  patientName,
  serviceName,
  practitionerName,
  onPaymentSuccess,
  onCancel,
  compact = false,
  appliedPromoDiscount,
}: FinancialPaymentControlProps) {
  const { locale } = useSafeLocale();
  const isAr = isArabicLocale(locale);
  const appCopy = isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en;
  const formInsuranceCopy = getFormFieldsCopy(isAr ? 'ar' : 'en').insurance;
  const copy = appCopy.feeCollectionModal;
  const pcCopy = appCopy.paymentControl;
  const discountCopy = getCatalogDiscountsCopy(locale);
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
  const [insurancePlan, setInsurancePlan] = useState<string>(
    initialSnapshot?.insurancePlan || ''
  );
  const [insurancePolicyNo, setInsurancePolicyNo] = useState<string>(
    initialSnapshot?.insurancePolicyNo || ''
  );
  const [copayAmount, setCopayAmount] = useState<number>(
    initialSnapshot?.copayAmount || 0
  );

  const insurancePayorOptions = useMemo(
    () =>
      getInsurancePayorOptions(
        formInsuranceCopy.typeBadges,
        formInsuranceCopy.plansCount
      ),
    [formInsuranceCopy.typeBadges, formInsuranceCopy.plansCount]
  );

  const insurancePlanOptions = useMemo(
    () => (insuranceCompany ? getInsurancePlanOptions(insuranceCompany) : []),
    [insuranceCompany]
  );

  const handleInsuranceCompanyChange = (nextCompany: string) => {
    setInsuranceCompany(nextCompany);
    if (nextCompany !== insuranceCompany) {
      setInsurancePlan('');
    }
  };

  // Collection-specific paid amount state
  const gross = Math.max(0, serviceFeeGross || 0);

  const { discountAmount, netAmount } = useMemo(
    () =>
      resolveCollectionAmounts({
        mode,
        gross,
        discountType,
        discountValue,
        initialDiscountAmount: initialSnapshot?.discountAmount,
        initialNetAmount: initialSnapshot?.netAmount,
      }),
    [
      mode,
      gross,
      discountType,
      discountValue,
      initialSnapshot?.discountAmount,
      initialSnapshot?.netAmount,
    ]
  );

  const isCustomEditedRef = React.useRef(
    mode === 'creation' &&
      initialSnapshot?.paidAmount !== undefined &&
      initialSnapshot.paidAmount > 0
  );
  const prevNetRef = React.useRef(netAmount);
  const prevExpectedBalanceRef = React.useRef(
    Math.max(0, netAmount - (initialSnapshot?.paidAmount || 0))
  );

  // Amount paid input state - prefilled with service net amount (or outstanding balance in collection mode)
  const [customPaidAmount, setCustomPaidAmount] = useState<number>(() => {
    if (mode === 'collection') {
      const prevPaid = initialSnapshot?.paidAmount || 0;
      return Math.max(0, netAmount - prevPaid);
    }
    if (initialSnapshot?.paidAmount !== undefined && initialSnapshot.paidAmount > 0) {
      return initialSnapshot.paidAmount;
    }
    return netAmount;
  });

  // Keep paid amount prefilled with service amount when service fee or discount changes
  useEffect(() => {
    if (mode === 'creation') {
      if (!isCustomEditedRef.current || customPaidAmount === 0 || customPaidAmount === prevNetRef.current) {
        if (paymentOption === 'immediate') {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setCustomPaidAmount(netAmount);
        }
      } else if (customPaidAmount > netAmount) {
        setCustomPaidAmount(netAmount);
      }
    } else if (mode === 'collection') {
      const prevPaid = initialSnapshot?.paidAmount || 0;
      const expectedBalance = Math.max(0, netAmount - prevPaid);
      if (
        !isCustomEditedRef.current ||
        customPaidAmount === 0 ||
        customPaidAmount === prevExpectedBalanceRef.current ||
        customPaidAmount > expectedBalance
      ) {
        setCustomPaidAmount(expectedBalance);
      }
      prevExpectedBalanceRef.current = expectedBalance;
    }
    prevNetRef.current = netAmount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        insurancePlan: paymentMode === 'Insurance' ? insurancePlan.trim() || undefined : undefined,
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
    insurancePlan,
    insurancePolicyNo,
    copayAmount,
    onChange,
  ]);

  // Helper to determine active preset selection
  const currentPresetValue = useMemo(() => {
    if (netAmount > 0 && customPaidAmount === netAmount) return 'full';
    if (netAmount > 0 && customPaidAmount === Math.round(netAmount * 0.75)) return 'p75';
    if (netAmount > 0 && customPaidAmount === Math.round(netAmount / 2)) return 'p50';
    if (netAmount > 0 && customPaidAmount === Math.round(netAmount * 0.25)) return 'p25';
    if (customPaidAmount === 0) return 'zero';
    return 'custom';
  }, [customPaidAmount, netAmount]);

  const handlePresetSelectChange = (presetId: string) => {
    if (presetId === 'full') {
      isCustomEditedRef.current = false;
      setCustomPaidAmount(netAmount);
    } else if (presetId === 'p75') {
      isCustomEditedRef.current = true;
      setCustomPaidAmount(Math.round(netAmount * 0.75));
    } else if (presetId === 'p50') {
      isCustomEditedRef.current = true;
      setCustomPaidAmount(Math.round(netAmount / 2));
    } else if (presetId === 'p25') {
      isCustomEditedRef.current = true;
      setCustomPaidAmount(Math.round(netAmount * 0.25));
    } else if (presetId === 'zero') {
      isCustomEditedRef.current = true;
      setCustomPaidAmount(0);
    }
  };

  // Handle immediate payment submit in collection mode
  const handleCollectionSubmit = () => {
    if (!appointmentId || !patientId) {
      setErrorMsg(copy.errorNoId);
      return;
    }

    if (customPaidAmount <= 0) {
      setErrorMsg(copy.errorZeroAmount);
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
          insurancePlan: paymentMode === 'Insurance' ? insurancePlan.trim() || undefined : undefined,
          insurancePolicyNo: paymentMode === 'Insurance' ? insurancePolicyNo.trim() : undefined,
          copayAmount: paymentMode === 'Insurance' ? copayAmount : undefined,
        });

        if (res.success && res.receipt) {
          onPaymentSuccess?.(res.receipt);
        } else {
          setErrorMsg(res.error || (isAr ? 'تعذر تسجيل عملية التحصيل.' : 'Failed to record fee collection.'));
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : isAr
            ? 'حدث خطأ غير متوقع أثناء معالجة السداد.'
            : 'An unexpected error occurred while processing payment.'
        );
      }
    });
  };

  const previouslyPaid = initialSnapshot?.paidAmount || 0;
  const remainingDue = Math.max(0, netAmount - previouslyPaid);
  const projectedRemaining = Math.max(0, remainingDue - (customPaidAmount || 0));
  const collectionCurrentStatus = resolveCollectionModalHeaderStatus({
    netAmount,
    previouslyPaid,
    persistedStatus: initialSnapshot?.paymentStatus,
    persistedPaymentMode: initialSnapshot?.paymentMode,
  });

  // Dedicated modern modal view for fee collection
  if (mode === 'collection') {
    return (
      <div className="flex flex-col h-full w-full bg-white text-slate-900" dir={isAr ? 'rtl' : 'ltr'}>
        {/* Header: Patient summary, status badge & close */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-100 bg-gradient-to-r from-emerald-50/70 via-slate-50/50 to-white shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Coins className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg leading-tight truncate">
                  {patientId ? (
                    <AppointmentPatientTrigger
                      patientId={patientId}
                      patientName={patientName || copy.title}
                      locale={isAr ? 'ar' : 'en'}
                      className="font-extrabold text-slate-900 text-base sm:text-lg leading-tight"
                    />
                  ) : (
                    patientName || copy.title
                  )}
                </h3>
                {patientId && (
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-white text-slate-600 border border-slate-200/80 shadow-2xs">
                    #{patientId}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <ServiceBadge serviceCode={serviceName} fallbackType={serviceName} />
                {practitionerName && (
                  <span className="text-xs text-slate-500 font-medium">
                    {isAr ? `• د. ${practitionerName}` : `• Dr. ${practitionerName}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge
              variant="outline"
              className={cn(
                'font-mono text-xs font-bold px-3 py-1 shadow-2xs',
                collectionCurrentStatus === 'Paid' && 'border-emerald-500 bg-emerald-50 text-emerald-800',
                collectionCurrentStatus === 'Partially Paid' && 'border-blue-500 bg-blue-50 text-blue-800',
                collectionCurrentStatus === 'Unpaid' && 'border-amber-500 bg-amber-50 text-amber-800',
                collectionCurrentStatus === 'Insurance' && 'border-indigo-500 bg-indigo-50 text-indigo-800',
                collectionCurrentStatus === 'Free' && 'border-purple-500 bg-purple-50 text-purple-800'
              )}
            >
              {collectionCurrentStatus === 'Paid' && pcCopy.ledger.statuses.paid}
              {collectionCurrentStatus === 'Partially Paid' && pcCopy.ledger.statuses.partiallyPaid}
              {collectionCurrentStatus === 'Unpaid' && pcCopy.ledger.statuses.unpaid}
              {collectionCurrentStatus === 'Insurance' && pcCopy.ledger.statuses.insurance}
              {collectionCurrentStatus === 'Free' && pcCopy.ledger.statuses.free}
            </Badge>

            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={copy.closeBtn}
                title={copy.closeBtn}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(92vh-145px)]">
          {errorMsg && (
            <div className="flex items-center gap-2.5 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-800 border border-rose-200 shadow-2xs">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span className="flex-1">{errorMsg}</span>
            </div>
          )}

          {/* 3-Tier Financial Ledger Cards */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {/* Card 1: Total Cost */}
            <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center flex flex-col justify-center">
              <span className="block text-[11px] font-medium text-slate-500 mb-1">{copy.totalCostLabel}</span>
              <span className="font-mono text-base sm:text-lg font-bold text-slate-800">
                {netAmount} <span className="text-[11px] font-sans font-normal text-slate-400">{pcCopy.amountSection.currency}</span>
              </span>
              {discountAmount > 0 && (
                <span className="block text-[10px] font-mono text-rose-600 mt-0.5">
                  {copy.grossBeforeDiscountLabel(gross, discountAmount)}
                </span>
              )}
            </div>

            {/* Card 2: Already Paid */}
            <div className="p-3 sm:p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200/70 text-center flex flex-col justify-center">
              <span className="block text-[11px] font-semibold text-blue-700 mb-1">{copy.alreadyPaidLabel}</span>
              <span className="font-mono text-base sm:text-lg font-bold text-blue-900">
                {previouslyPaid} <span className="text-[11px] font-sans font-normal text-blue-500">{pcCopy.amountSection.currency}</span>
              </span>
            </div>

            {/* Card 3: Remaining Due (Hero Metric) */}
            <div
              className={cn(
                'p-3 sm:p-3.5 rounded-2xl border text-center flex flex-col justify-center transition-all',
                remainingDue > 0
                  ? 'bg-amber-50/80 border-amber-300 shadow-2xs'
                  : 'bg-emerald-50/80 border-emerald-300'
              )}
            >
              <span
                className={cn(
                  'block text-[11px] font-bold mb-1',
                  remainingDue > 0 ? 'text-amber-800' : 'text-emerald-800'
                )}
              >
                {copy.remainingDueLabel}
              </span>
              <span
                className={cn(
                  'font-mono text-lg sm:text-xl font-black',
                  remainingDue > 0 ? 'text-amber-900' : 'text-emerald-900'
                )}
              >
                {remainingDue} <span className="text-xs font-sans font-bold">{pcCopy.amountSection.currency}</span>
              </span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span>{copy.paymentMethodLabel}</span>
              <span className="text-[11px] font-normal text-slate-400">
                {isAr ? 'اختر وسيلة الاستلام' : 'Choose payment method'}
              </span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PAYMENT_MODES.map((item) => {
                const Icon = item.icon;
                const isSelected = paymentMode === item.id;
                const modeLabel = pcCopy.modes[item.id as keyof typeof pcCopy.modes] || item.label;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPaymentMode(item.id)}
                    className={cn(
                      'relative flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer',
                      isAr ? 'text-right' : 'text-left',
                      isSelected
                        ? cn(item.activeColor, 'ring-2 ring-emerald-600 shadow-xs')
                        : 'bg-white border-slate-200/90 hover:border-slate-300 text-slate-700 hover:bg-slate-50/60'
                    )}
                    aria-label={modeLabel}
                  >
                    <div
                      className={cn(
                        'w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors',
                        isSelected ? item.iconActiveColor : 'bg-slate-100 text-slate-500'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate flex-1">{modeLabel}</span>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditional Insurance Subsection */}
          {paymentMode === 'Insurance' && (
            <div className="bg-indigo-50/60 p-4 rounded-2xl border border-indigo-200/80 space-y-3">
              <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-indigo-700" />
                {pcCopy.insuranceSection.title}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    {pcCopy.insuranceSection.companyLabel}
                  </label>
                  <SearchableCombobox
                    options={insurancePayorOptions}
                    value={insuranceCompany}
                    onValueChange={handleInsuranceCompanyChange}
                    placeholder={pcCopy.insuranceSection.companyPlaceholder}
                    searchPlaceholder={pcCopy.insuranceSection.companySearchPlaceholder}
                    emptyMessage={formInsuranceCopy.companyEmptyMessage}
                    clearLabel={formInsuranceCopy.clearLabel}
                    size="sm"
                    dir={isAr ? 'rtl' : 'ltr'}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    {pcCopy.insuranceSection.planLabel}
                  </label>
                  <SearchableCombobox
                    options={insurancePlanOptions}
                    value={insurancePlan}
                    onValueChange={setInsurancePlan}
                    disabled={!insuranceCompany || insurancePlanOptions.length === 0}
                    placeholder={
                      insuranceCompany
                        ? pcCopy.insuranceSection.planPlaceholder
                        : pcCopy.insuranceSection.planDisabledPlaceholder
                    }
                    searchPlaceholder={formInsuranceCopy.planSearchPlaceholder}
                    emptyMessage={formInsuranceCopy.planEmptyMessage}
                    clearLabel={formInsuranceCopy.clearLabel}
                    size="sm"
                    dir={isAr ? 'rtl' : 'ltr'}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    {pcCopy.insuranceSection.policyLabel}
                  </label>
                  <Input
                    value={insurancePolicyNo}
                    onChange={(e) => setInsurancePolicyNo(e.target.value)}
                    placeholder={pcCopy.insuranceSection.policyPlaceholder}
                    className="h-9 text-xs bg-white rounded-lg border-slate-300"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    {pcCopy.insuranceSection.copayLabel}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={copayAmount || ''}
                    onChange={(e) => setCopayAmount(Number(e.target.value) || 0)}
                    placeholder={pcCopy.insuranceSection.copayPlaceholder}
                    className="h-9 text-xs bg-white rounded-lg border-slate-300 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Amount to Collect Section with Quick Chips & Stepper */}
          <div className="p-4 rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-50/70 via-white to-emerald-50/30 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{copy.amountToCollectLabel}</span>
              </label>

              {/* Projected Balance Pill */}
              <span
                className={cn(
                  'text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border shadow-2xs',
                  projectedRemaining === 0
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                )}
              >
                {projectedRemaining === 0
                  ? copy.projectedBalanceAfterConfirm
                  : copy.projectedBalanceRemaining(projectedRemaining)}
              </span>
            </div>

            {/* Quick Preset Chips */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  isCustomEditedRef.current = false;
                  setCustomPaidAmount(remainingDue);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs',
                  customPaidAmount === remainingDue && remainingDue > 0
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50'
                )}
              >
                {copy.amountPresetFull(remainingDue)}
              </button>

              {remainingDue > 100 && (
                <button
                  type="button"
                  onClick={() => {
                    isCustomEditedRef.current = true;
                    setCustomPaidAmount(Math.round(remainingDue / 2));
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs',
                    customPaidAmount === Math.round(remainingDue / 2) && remainingDue > 0
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50'
                  )}
                >
                  {copy.amountPresetHalf(Math.round(remainingDue / 2))}
                </button>
              )}

              {remainingDue > 200 && (
                <button
                  type="button"
                  onClick={() => {
                    isCustomEditedRef.current = true;
                    setCustomPaidAmount(Math.round(remainingDue * 0.25));
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs',
                    customPaidAmount === Math.round(remainingDue * 0.25) && remainingDue > 0
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50'
                  )}
                >
                  {copy.amountPresetQuarter(Math.round(remainingDue * 0.25))}
                </button>
              )}
            </div>

            {/* Stepper + Big Numeric Display */}
            <div
              className={cn(
                'flex items-center rounded-2xl p-1 shadow-xs transition-colors border',
                customPaidAmount > 0
                  ? 'bg-orange-50/20 border-orange-400 ring-1 ring-orange-400/25'
                  : 'bg-white border-orange-300 hover:border-orange-400'
              )}
              dir="ltr"
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                onClick={() => {
                  isCustomEditedRef.current = true;
                  setCustomPaidAmount((prev) => Math.max(0, prev - 50));
                }}
                disabled={customPaidAmount <= 0}
                title={pcCopy.amountSection.stepper.decreaseTitle(50)}
                aria-label={pcCopy.amountSection.stepper.decreaseAria(50)}
              >
                <Minus className="h-4 w-4" />
              </Button>

              <div className="relative flex-1">
                <Input
                  type="number"
                  min={0}
                  max={remainingDue > 0 ? remainingDue : undefined}
                  step={10}
                  value={customPaidAmount}
                  onChange={(e) => {
                    isCustomEditedRef.current = true;
                    const val = Number(e.target.value);
                    setCustomPaidAmount(isNaN(val) ? 0 : Math.max(0, val));
                  }}
                  className="h-10 font-mono text-center text-lg sm:text-xl font-black bg-transparent text-slate-900 border-0 focus-visible:ring-0 shadow-none pr-8 pl-2"
                  aria-label={copy.amountToCollectLabel}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-orange-600/80 font-sans pointer-events-none select-none">
                  {pcCopy.amountSection.currency}
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                onClick={() => {
                  isCustomEditedRef.current = true;
                  setCustomPaidAmount((prev) => {
                    const next = prev + 50;
                    return remainingDue > 0 ? Math.min(remainingDue, next) : next;
                  });
                }}
                disabled={remainingDue > 0 && customPaidAmount >= remainingDue}
                title={pcCopy.amountSection.stepper.increaseTitle(50)}
                aria-label={pcCopy.amountSection.stepper.increaseAria(50)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Reference Number / Transaction Note */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-slate-500" />
                <span>{copy.referenceLabel}</span>
              </label>
              <span className="text-[10px] text-slate-400 font-medium bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60">
                {pcCopy.referenceSection.optionalBadge}
              </span>
            </div>
            <Input
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder={copy.placeholders[paymentMode as keyof typeof copy.placeholders] || copy.placeholders.Cash}
              className="h-10 text-xs bg-slate-50 hover:bg-white text-slate-900 border-slate-200 focus:border-emerald-600 rounded-xl transition-all shadow-2xs"
            />
          </div>
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/80 shrink-0">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={onCancel}
              disabled={isPending}
              className="h-11 px-5 rounded-xl text-xs font-bold border-slate-200 text-slate-700 hover:bg-white cursor-pointer"
            >
              {copy.cancelBtn}
            </Button>
          )}

          <Button
            type="button"
            size="default"
            onClick={handleCollectionSubmit}
            disabled={isPending || customPaidAmount <= 0}
            className="h-11 px-6 rounded-xl font-bold text-xs sm:text-sm gap-2 shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer flex-1 sm:flex-initial transition-all"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{copy.submittingBtn}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>{copy.submitBtn(customPaidAmount)}</span>
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-border/80 bg-card p-4 text-card-foreground shadow-xs transition-all',
        compact ? 'p-3 space-y-3' : 'space-y-4'
      )}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Header section with Fee & Status badges */}
      <div className="flex items-center justify-between p-3.5 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-100/70 border border-emerald-300/80 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs shrink-0">
            <Receipt className="h-4.5 w-4.5 stroke-[2.2]" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-emerald-950">
              {pcCopy.ledger.title}
            </h4>
            {patientName && (
              <p className="text-xs text-emerald-800 font-medium mt-0.5">
                {pcCopy.ledger.patientPrefix(patientName)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn(
              'font-mono text-xs font-bold px-3 py-1 shadow-2xs',
              calculatedStatus === 'Paid' && 'border-emerald-500 bg-white text-emerald-800',
              calculatedStatus === 'Partially Paid' && 'border-blue-500 bg-white text-blue-800',
              calculatedStatus === 'Unpaid' && 'border-amber-500 bg-white text-amber-800',
              calculatedStatus === 'Insurance' && 'border-indigo-500 bg-white text-indigo-800',
              calculatedStatus === 'Free' && 'border-purple-500 bg-white text-purple-800'
            )}
          >
            {calculatedStatus === 'Paid' && pcCopy.ledger.statuses.paid}
            {calculatedStatus === 'Partially Paid' && pcCopy.ledger.statuses.partiallyPaid}
            {calculatedStatus === 'Unpaid' && pcCopy.ledger.statuses.unpaid}
            {calculatedStatus === 'Insurance' && pcCopy.ledger.statuses.insurance}
            {calculatedStatus === 'Free' && pcCopy.ledger.statuses.free}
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
      {(() => {
        const promoDiscount =
          mode === 'creation' && appliedPromoDiscount && appliedPromoDiscount.discount_amount > 0
            ? appliedPromoDiscount.discount_amount
            : 0;
        const displayGross = gross + promoDiscount;
        const displayDiscount = discountAmount + promoDiscount;
        return (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 bg-muted/30 p-3 rounded-lg border border-border/50 text-center">
            <div>
              <span className="block text-xs text-muted-foreground mb-0.5">{pcCopy.ledger.grossLabel}</span>
              <span className="font-mono text-base font-bold text-foreground">
                {displayGross} {pcCopy.amountSection.currency}
              </span>
            </div>

            <div>
              <span className="block text-xs text-muted-foreground mb-0.5">{pcCopy.ledger.discountLabel}</span>
              <span className="font-mono text-base font-semibold text-rose-600">
                {displayDiscount > 0 ? `-${displayDiscount}` : '0'} {pcCopy.amountSection.currency}
              </span>
            </div>

            <div>
              <span className="block text-xs text-muted-foreground mb-0.5">{pcCopy.ledger.netLabel}</span>
              <span className="font-mono text-base font-bold text-emerald-700">
                {netAmount} {pcCopy.amountSection.currency}
              </span>
            </div>

            <div>
              <span className="block text-xs text-muted-foreground mb-0.5">{pcCopy.ledger.remainingLabel}</span>
              <span
                className={cn(
                  'font-mono text-base font-bold',
                  remainingBalance > 0 ? 'text-amber-700' : 'text-muted-foreground'
                )}
              >
                {remainingBalance} {pcCopy.amountSection.currency}
              </span>
            </div>
          </div>
        );
      })()}

      {/* Discount Configuration (Modern Segmented Design) */}
      {mode === 'creation' && (
        <div className="border-t border-slate-200/80 pt-4 pb-1 space-y-3">
          {appliedPromoDiscount && appliedPromoDiscount.discount_amount > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-[#1C3B2B] flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-[#C59B48] shrink-0" />
                  <span className="truncate">
                    {discountCopy.badges.autoPromoLabel}: {appliedPromoDiscount.title}
                  </span>
                </div>
                <div className="text-[10px] text-emerald-700 mt-0.5">
                  {discountCopy.badges.autoPromoReadOnlyHint}
                </div>
              </div>
              <span className="font-mono font-bold text-emerald-800 shrink-0">
                -{appliedPromoDiscount.discount_amount} {pcCopy.amountSection.currency}
              </span>
            </div>
          )}
          <div className="p-3.5 sm:p-4 rounded-xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/50 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{pcCopy.ledger.discountTitle}</span>
              </label>
              {discountAmount > 0 && (
                <span className="text-[11px] font-bold font-mono text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 shadow-2xs">
                  {pcCopy.ledger.savedPatient(discountAmount)}
                </span>
              )}
            </div>

            {/* Segmented Control Bar */}
            <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-3 gap-1 border border-slate-200/60 max-w-md">
              <button
                type="button"
                onClick={() => {
                  setDiscountType('none');
                  setDiscountValue(0);
                }}
                className={cn(
                  'h-8 px-2 text-xs rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  discountType === 'none'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                )}
              >
                <span>{pcCopy.ledger.discountNone}</span>
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('percent')}
                className={cn(
                  'h-8 px-2 text-xs rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  discountType === 'percent'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                )}
              >
                <Percent className="h-3.5 w-3.5" />
                <span>{pcCopy.ledger.discountPercent}</span>
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('fixed')}
                className={cn(
                  'h-8 px-2 text-xs rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  discountType === 'fixed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                )}
              >
                <Coins className="h-3.5 w-3.5" />
                <span>{pcCopy.ledger.discountFixed}</span>
              </button>
            </div>

            {/* Active Discount Drawer with Presets & Suffix */}
            {discountType !== 'none' && (
              <div className="flex items-center gap-2.5 flex-wrap pt-1 animate-in fade-in-50 duration-200">
                <div className="relative w-28 sm:w-32 shrink-0" dir="ltr">
                  <Input
                    type="number"
                    min={0}
                    max={discountType === 'percent' ? 100 : gross}
                    value={discountValue || ''}
                    onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                    placeholder={discountType === 'percent' ? (isAr ? 'مثال: 10' : 'e.g. 10') : (isAr ? 'مثال: 50' : 'e.g. 50')}
                    className={cn(
                      'h-9 text-xs font-mono font-bold rounded-lg shadow-2xs pr-8 pl-3 transition-all',
                      'focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/30',
                      discountValue > 0
                        ? 'border-emerald-600 ring-1 ring-emerald-500/30 bg-emerald-50/30 text-emerald-950'
                        : 'border-emerald-400/90 ring-1 ring-emerald-400/20 bg-white text-slate-900 hover:border-emerald-500'
                    )}
                    aria-label={pcCopy.ledger.discountAriaLabel}
                  />
                  <span
                    className={cn(
                      'absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold font-sans pointer-events-none select-none transition-colors',
                      discountValue > 0 ? 'text-emerald-700' : 'text-emerald-600/70'
                    )}
                  >
                    {discountType === 'percent' ? '%' : pcCopy.amountSection.currency}
                  </span>
                </div>

                {/* Quick Presets for percentage */}
                {discountType === 'percent' && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[10, 15, 20, 50, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDiscountValue(pct)}
                        className={cn(
                          'px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer shadow-2xs',
                          discountValue === pct
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                        )}
                      >
                        {pct === 100 ? pcCopy.ledger.discountFullGrant : `${pct}%`}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Creation Mode: Payment Timing Decision */}
      {mode === 'creation' && (
        <div className="border-t border-slate-200/80 pt-4 pb-1">
          <label className="text-xs font-bold text-slate-800 block pb-3">{pcCopy.timingLabel}</label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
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
              <span>{pcCopy.timingOptions.immediate.title}</span>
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
              <span>{pcCopy.timingOptions.later.title}</span>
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
              <span>{pcCopy.timingOptions.insurance.title}</span>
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
              <span>{pcCopy.timingOptions.free.title}</span>
            </button>
          </div>
        </div>
      )}

      {/* Payment Mode Selector (when paying immediately) */}
      {(paymentOption === 'immediate' || paymentOption === 'insurance') && (
        <div className="border-t border-slate-200/80 pt-4 pb-1">
          <label className="text-xs font-bold text-slate-800 block pb-3">{pcCopy.modesLabel}</label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PAYMENT_MODES.map((item) => {
              const Icon = item.icon;
              const isSelected = paymentMode === item.id;
              const modeLabel = pcCopy.modes[item.id as keyof typeof pcCopy.modes] || item.label;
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
                  aria-label={modeLabel}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{modeLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Conditional Insurance Subsection */}
          {paymentMode === 'Insurance' && (
            <div className="bg-indigo-50/50 p-3 rounded-lg border border-indigo-100 space-y-2 mt-2">
              <span className="text-xs font-semibold text-indigo-900 block flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-indigo-700" />
                {pcCopy.insuranceSection.title}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">
                    {pcCopy.insuranceSection.companyLabel}
                  </label>
                  <SearchableCombobox
                    options={insurancePayorOptions}
                    value={insuranceCompany}
                    onValueChange={handleInsuranceCompanyChange}
                    placeholder={pcCopy.insuranceSection.companyPlaceholder}
                    searchPlaceholder={pcCopy.insuranceSection.companySearchPlaceholder}
                    emptyMessage={formInsuranceCopy.companyEmptyMessage}
                    clearLabel={formInsuranceCopy.clearLabel}
                    size="sm"
                    dir={isAr ? 'rtl' : 'ltr'}
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">
                    {pcCopy.insuranceSection.planLabel}
                  </label>
                  <SearchableCombobox
                    options={insurancePlanOptions}
                    value={insurancePlan}
                    onValueChange={setInsurancePlan}
                    disabled={!insuranceCompany || insurancePlanOptions.length === 0}
                    placeholder={
                      insuranceCompany
                        ? pcCopy.insuranceSection.planPlaceholder
                        : pcCopy.insuranceSection.planDisabledPlaceholder
                    }
                    searchPlaceholder={formInsuranceCopy.planSearchPlaceholder}
                    emptyMessage={formInsuranceCopy.planEmptyMessage}
                    clearLabel={formInsuranceCopy.clearLabel}
                    size="sm"
                    dir={isAr ? 'rtl' : 'ltr'}
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">
                    {pcCopy.insuranceSection.policyLabel}
                  </label>
                  <Input
                    value={insurancePolicyNo}
                    onChange={(e) => setInsurancePolicyNo(e.target.value)}
                    placeholder={pcCopy.insuranceSection.policyPlaceholder}
                    className="h-9 text-xs bg-white rounded-lg border-slate-300"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">
                    {pcCopy.insuranceSection.copayLabel}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={copayAmount || ''}
                    onChange={(e) => setCopayAmount(Number(e.target.value) || 0)}
                    placeholder={pcCopy.insuranceSection.copayPlaceholder}
                    className="h-9 text-xs bg-white rounded-lg border-slate-300 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Payment Amount & Reference Cards in Balanced Same-Row Layout */}
          <div className="p-3 sm:p-4 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/30 via-slate-50/40 to-teal-50/20 shadow-xs mt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 items-stretch">
              {/* Card 1: Payment Amount, Preset Dropdown & Stepper */}
              <div className="p-3.5 sm:p-4 rounded-xl border border-slate-200/90 bg-white shadow-2xs space-y-3 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{pcCopy.amountSection.title}</span>
                  </label>
                  {netAmount > 0 && (
                    <span className="text-[11px] text-emerald-800 font-bold font-mono bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/80 shrink-0">
                      {pcCopy.amountSection.serviceFee(netAmount)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Preset Dropdown */}
                  <div className="relative flex-1 min-w-0">
                    <select
                      value={currentPresetValue}
                      onChange={(e) => handlePresetSelectChange(e.target.value)}
                      className="w-full h-10 pr-3 pl-8 text-xs font-bold rounded-xl bg-slate-50 hover:bg-white border border-slate-300 text-slate-800 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer shadow-2xs appearance-none font-sans transition-all truncate"
                      aria-label={pcCopy.amountSection.presetAriaLabel}
                    >
                      <option value="full">{pcCopy.amountSection.presets.full(netAmount)}</option>
                      {netAmount > 0 && (
                        <>
                          <option value="p75">{pcCopy.amountSection.presets.p75(Math.round(netAmount * 0.75))}</option>
                          <option value="p50">{pcCopy.amountSection.presets.p50(Math.round(netAmount / 2))}</option>
                          <option value="p25">{pcCopy.amountSection.presets.p25(Math.round(netAmount * 0.25))}</option>
                        </>
                      )}
                      <option value="zero">{pcCopy.amountSection.presets.zero}</option>
                      {currentPresetValue === 'custom' && (
                        <option value="custom" disabled>
                          {pcCopy.amountSection.presets.custom(customPaidAmount)}
                        </option>
                      )}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Integrated Stepper */}
                  <div
                    className={cn(
                      'flex items-center rounded-xl p-0.5 shadow-2xs shrink-0 transition-colors border',
                      'focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/30',
                      customPaidAmount > 0
                        ? 'bg-orange-50/30 border-orange-400 ring-1 ring-orange-400/30'
                        : 'bg-slate-50 border-orange-300 hover:border-orange-400'
                    )}
                    dir="ltr"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg cursor-pointer"
                      onClick={() => {
                        isCustomEditedRef.current = true;
                        setCustomPaidAmount((prev) => {
                          const step = 50;
                          const remainder = prev % step;
                          if (remainder !== 0) return Math.max(0, prev - remainder);
                          return Math.max(0, prev - step);
                        });
                      }}
                      disabled={customPaidAmount <= 0}
                      title={pcCopy.amountSection.stepper.decreaseTitle(50)}
                      aria-label={pcCopy.amountSection.stepper.decreaseAria(50)}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>

                    <div className="relative w-20 sm:w-24">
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
                        className={cn(
                          'h-8 font-mono text-center text-xs font-black border-0 bg-transparent shadow-none focus:outline-none focus-visible:ring-0 pr-6 pl-1 transition-all',
                          customPaidAmount > 0 ? 'text-orange-950' : 'text-slate-900'
                        )}
                        aria-label={pcCopy.amountSection.title}
                      />
                      <span
                        className={cn(
                          'absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold font-sans pointer-events-none select-none transition-colors',
                          customPaidAmount > 0 ? 'text-orange-700' : 'text-orange-600/70'
                        )}
                      >
                        {pcCopy.amountSection.currency}
                      </span>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg cursor-pointer"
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
                      title={pcCopy.amountSection.stepper.increaseTitle(50)}
                      aria-label={pcCopy.amountSection.stepper.increaseAria(50)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Card 2: Reference Number in the Same Row */}
              <div className="p-3.5 sm:p-4 rounded-xl border border-slate-200/90 bg-white shadow-2xs space-y-3 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{pcCopy.referenceSection.label}</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60">
                    {pcCopy.referenceSection.optionalBadge}
                  </span>
                </div>

                <div className="space-y-1">
                  <Input
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder={pcCopy.referenceSection.placeholder}
                    className="h-10 text-xs bg-slate-50 hover:bg-white text-slate-900 border-slate-300 rounded-xl shadow-2xs focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                    aria-label={pcCopy.referenceSection.ariaLabel}
                  />
                  <span className="text-[11px] text-slate-500 block leading-tight pt-0.5">
                    {pcCopy.referenceSection.hint}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
