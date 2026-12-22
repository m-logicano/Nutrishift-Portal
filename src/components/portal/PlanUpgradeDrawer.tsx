'use client';

import React, { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, ArrowUpRight, AlertCircle, Loader2 } from 'lucide-react';
import { PLANS } from '@/modules/subscriptions/plans';
import type { PlanTier } from '@/modules/subscriptions/types';
import type { ProrationResult } from '@/modules/subscriptions/proration';
import { computePlanProrationAction, initiateCheckoutAction } from '@/actions/billing';

interface PlanUpgradeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentPlanId?: PlanTier;
  cycleStartDate?: string;
  cycleEndDate?: string;
  currency?: 'EGP' | 'USD';
}

function getDefaultCycleWindow(): { start: string; end: string } {
  const now = Date.now();
  return {
    start: new Date(now - 15 * 86400000).toISOString(),
    end: new Date(now + 15 * 86400000).toISOString(),
  };
}

export function PlanUpgradeDrawer({
  isOpen,
  onClose,
  currentPlanId = 'starter',
  cycleStartDate,
  cycleEndDate,
  currency = 'EGP',
}: PlanUpgradeDrawerProps) {
  const [defaultCycle] = useState(getDefaultCycleWindow);
  const resolvedStartDate = cycleStartDate ?? defaultCycle.start;
  const resolvedEndDate = cycleEndDate ?? defaultCycle.end;
  const [selectedPlanId, setSelectedPlanId] = useState<PlanTier>('vip');
  const [proration, setProration] = useState<ProrationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Compute proration when target plan changes
  useEffect(() => {
    if (!isOpen || !selectedPlanId || selectedPlanId === currentPlanId) return;
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        setLoading(true);
        setError(null);
      }
    });

    computePlanProrationAction(
      selectedPlanId,
      currentPlanId,
      resolvedStartDate,
      resolvedEndDate
    )
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          setProration(res.proration);
        } else {
          setError(res.error);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedPlanId, currentPlanId, resolvedStartDate, resolvedEndDate]);

  const handleProceed = async () => {
    setLoading(true);
    await initiateCheckoutAction(selectedPlanId);
    setLoading(false);
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] sm:w-full max-w-xl max-h-[90dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#0f172a] border border-slate-800 p-6 shadow-2xl text-right text-slate-100 font-cairo outline-none"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <Dialog.Title className="text-lg font-bold flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-[#C59B48]" />
                ترقية الباقة العلاجية (Prorated Upgrade)
              </Dialog.Title>
              <p className="text-xs text-slate-400 mt-1">
                يتم احتساب الرصيد المتبقي من باقتك الحالية وخصمه تلقائياً من تكلفة الترقية
              </p>
            </div>
            <Dialog.Close className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Select New Plan */}
          <div className="mt-4 space-y-3">
            <label className="text-xs font-semibold text-slate-300 block">
              اختر الباقة المراد الترقية إليها:
            </label>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(PLANS).map(plan => {
                const isCurrent = plan.id === currentPlanId;
                const isSelected = plan.id === selectedPlanId;
                return (
                  <button
                    key={plan.id}
                    disabled={isCurrent}
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`p-3 rounded-xl border text-right transition-all ${
                      isSelected
                        ? 'border-[#C59B48] bg-[#C59B48]/10 shadow-md'
                        : isCurrent
                        ? 'border-slate-800/40 bg-slate-900/30 text-slate-500 cursor-not-allowed'
                        : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-xs">{plan.nameAr}</span>
                      {isCurrent && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          الحالية
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#C59B48] mt-2">
                      {currency === 'EGP' ? `${plan.priceEGP} ج.م` : `$${plan.priceUSD}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Proration Calculation Box */}
          {loading ? (
            <div className="py-8 flex justify-center items-center gap-2 text-slate-400 text-xs">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري احتساب الفروق المالية...</span>
            </div>
          ) : proration ? (
            <div className="mt-5 p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>الأيام المتبقية في الدورة الحالية:</span>
                <span className="font-semibold">{proration.remainingDays} يوم</span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>رصيدك الدائن المحول من باقتك الحالية:</span>
                <span className="font-bold">
                  - {currency === 'EGP' ? `${proration.creditAppliedEGP} ج.م` : `$${proration.creditAppliedUSD}`}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-800 text-sm font-bold">
                <span className="text-slate-100">المبلغ المستحق سداده للترقية:</span>
                <span className="text-[#C59B48] text-base">
                  {currency === 'EGP' ? `${proration.amountDueEGP} ج.م` : `$${proration.amountDueUSD}`}
                </span>
              </div>
            </div>
          ) : null}

          {/* Footer CTA */}
          <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center">
            <button
              onClick={onClose}
              className="px-4 py-2 hover:bg-slate-800 text-slate-400 text-xs rounded-xl"
            >
              إلغاء
            </button>
            <button
              disabled={loading || selectedPlanId === currentPlanId}
              onClick={handleProceed}
              className="px-6 py-2.5 bg-gradient-to-r from-[#C59B48] to-[#d4af5d] hover:brightness-105 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 shadow-lg"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  جاري المعالجة...
                </>
              ) : (
                'الانتقال للدفع وتفعيل الترقية'
              )}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
