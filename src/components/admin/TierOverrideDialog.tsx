'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Shield, X, AlertTriangle, CheckCircle2, Loader2, Calendar } from 'lucide-react';
import { overridePatientTierAction } from '@/actions/admin';
import type { PlanTier } from '@/modules/subscriptions/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface TierOverrideDialogProps {
  patientId: string;
  patientName: string;
  currentTier: string;
  staffRole?: string;
}

const TIERS: { id: PlanTier | 'free'; label: string; desc: string }[] = [
  { id: 'free', label: 'مجاني (Free)', desc: 'وصول أساسي للبوابة والملفات بدون ميزات استشارية' },
  { id: 'starter', label: 'ستارتر (Starter)', desc: 'كشف شهري واستشارات الذكاء الاصطناعي الأساسية' },
  { id: 'vip', label: 'VIP (الأكثر طلباً)', desc: 'متابعة أسبوعية، حميات مخصصة، وأولوية الاستشارات' },
  { id: 'intensive', label: 'مكثف (Intensive)', desc: 'برنامج متابعة مكثف مع تعديل دوري للأنظمة' },
  { id: 'elite', label: 'إيليت (Elite)', desc: 'رعاية شاملة كبار الشخصيات واتصال مباشر مع الاستشاري' },
];

export function TierOverrideDialog({
  patientId,
  patientName,
  currentTier,
  staffRole,
}: TierOverrideDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<PlanTier | 'free'>(
    (currentTier as PlanTier | 'free') || 'free'
  );
  const [reason, setReason] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const isAdmin = staffRole === 'admin';

  if (!isAdmin) {
    return null; // Only system administrators can override subscription tiers
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!reason.trim()) {
      setStatusMessage({ type: 'error', text: 'يرجى كتابة سبب تغيير الباقة للأغراض الرقابية والمالية.' });
      return;
    }

    startTransition(async () => {
      const res = await overridePatientTierAction({
        patientId,
        newTier: selectedTier,
        reason: reason.trim(),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });

      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: `تم ترقية وتحديث باقة المريض إلى (${res.newTier}) بنجاح وتسجيلها في ERPNext.`,
        });
        setTimeout(() => {
          setOpen(false);
          setStatusMessage(null);
        }, 1500);
      } else {
        setStatusMessage({ type: 'error', text: res.error || 'فشل تحديث باقة المريض.' });
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          variant="gold"
          size="sm"
          className="h-8.5 px-3 gap-1.5 text-xs font-semibold shadow-xs"
          title="تغيير باقة الاشتراك يدوياً"
        >
          <Shield className="w-3.5 h-3.5" />
          <span>تعديل الباقة يدوياً (Admin)</span>
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 font-sans text-slate-900 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">تعديل باقة المريض اليدوي</h3>
                <p className="text-xs text-slate-500">
                  {patientName} ({patientId})
                </p>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Feedback message */}
            {statusMessage && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  statusMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {statusMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Current Tier Note */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between text-slate-700">
              <span>الباقة المسجلة حالياً:</span>
              <Badge variant="gold">{currentTier}</Badge>
            </div>

            {/* Select New Tier */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                اختر الباقة الجديدة المعتمدة:
              </label>
              <div className="grid grid-cols-1 gap-2">
                {TIERS.map((t) => (
                  <label
                    key={t.id}
                    className={`p-3 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition ${
                      selectedTier === t.id
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-medium'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900">{t.label}</div>
                      <div className="text-[11px] text-slate-500">{t.desc}</div>
                    </div>
                    <input
                      type="radio"
                      name="tier"
                      value={t.id}
                      checked={selectedTier === t.id}
                      onChange={() => setSelectedTier(t.id)}
                      className="accent-emerald-600"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Reason input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                سبب التعديل اليدوي (مطلوب للتدقيق):
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="مثال: تم استلام المبلغ نقداً / تحويل إنستاباي، أو ترقية شرفية..."
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 transition shadow-xs"
                required
              />
            </div>

            {/* Optional Expiry Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                <span>تاريخ انتهاء صلاحية الترقية (اختياري):</span>
              </label>
              <Input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
              <p className="text-[11px] text-slate-500">
                في حال تحديد تاريخ، ستسجل في الذاكرة لتنبيه الإدارة عند انتهائها.
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isPending}
                className="gap-2 font-semibold"
              >
                {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>حفظ واعتماد الباقة في ERPNext</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
