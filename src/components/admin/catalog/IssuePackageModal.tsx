'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type {
  CompositePackage,
  PatientPackageEntitlement,
} from '@/modules/catalog/domain/catalog.types';
import { createPatientPackageEntitlementAction } from '@/actions/catalog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  packages: Record<string, CompositePackage>;
  onIssued?: (entitlement: PatientPackageEntitlement) => void;
}

export function IssuePackageModal({
  open,
  onOpenChange,
  patientId,
  patientName,
  packages,
  onIssued,
}: Props) {
  const packageList = Object.values(packages).filter((p) => p.is_active);
  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    packageList[0]?.id || ''
  );
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const selectedPkg = packages[selectedPackageId] || packageList[0];

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg || !patientId) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await createPatientPackageEntitlementAction(patientId, selectedPkg.id);
      if (res.success && res.entitlement) {
        setFeedback({ type: 'success', message: res.message });
        onIssued?.(res.entitlement);
        setTimeout(() => {
          onOpenChange(false);
          setFeedback(null);
        }, 900);
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 animate-in fade-in-0 duration-200" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl z-50 border border-slate-100 animate-in fade-in-0 zoom-in-95 duration-200"
          dir="rtl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shadow-xs">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  إصدار وتفعيل باقة علاجية
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  تخصيص رصيد جلسات للمريض: <strong className="text-slate-800">{patientName}</strong>
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl text-xs flex items-center gap-2 mt-4 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <form onSubmit={handleIssue} className="space-y-4 pt-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                اختر الباقة العلاجية المطلوبة:
              </label>
              {packageList.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  لا توجد باقات علاجية نشطة حالياً. يرجى إنشاء باقة في كتالوج الخدمات أولاً.
                </div>
              ) : (
                <div className="space-y-2">
                  <select
                    value={selectedPackageId}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    className="w-full text-xs h-10 rounded-xl border border-slate-300 bg-white px-3 font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  >
                    {packageList.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.package_name} ({pkg.package_rate_egp.toLocaleString()} EGP) - صالحة {pkg.validity_days} يوم
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {selectedPkg && (
              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200/80 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-purple-200/50">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span className="text-xs font-bold text-purple-950">تفاصيل رصيد الباقة</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] text-purple-800 border-purple-300 bg-white">
                    صلاحية {selectedPkg.validity_days} يوماً
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 block">الجلسات المضمنة في الرصيد:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedPkg.items.map((it) => (
                      <div
                        key={it.service_id}
                        className="p-2 rounded-xl bg-white border border-purple-100 flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-800 font-medium truncate">{it.service_name}</span>
                        <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                          {it.quantity} جلسة
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-purple-200/50 flex items-center justify-between text-xs font-bold text-purple-900">
                  <span>سعر الباقة المستحق:</span>
                  <span className="font-mono text-sm">{selectedPkg.package_rate_egp.toLocaleString()} EGP</span>
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="text-xs"
              >
                إلغاء
              </Button>

              <Button
                type="submit"
                size="sm"
                disabled={isPending || packageList.length === 0}
                className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 shadow-sm"
              >
                {isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>إصدار وتفعيل الباقة للمريض</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
