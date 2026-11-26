'use client';

import React, { useState, useTransition } from 'react';
import { updateCatalogConfigAction, updateClinicDefaultsAction } from '@/actions/admin';
import type { CatalogConfig } from '@/modules/admin/clinic-settings.types';
import { Layers, Save, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface Props {
  initialConfig: CatalogConfig;
  initialFxRate: number;
}

export function CatalogConfigPanel({ initialConfig, initialFxRate }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [allowedGroups, setAllowedGroups] = useState(initialConfig.allowedItemGroups.join('\n'));
  const [excludedGroups, setExcludedGroups] = useState(initialConfig.excludedItemGroups.join('\n'));
  const [subscriptionCodes, setSubscriptionCodes] = useState(
    initialConfig.subscriptionPackageItemCodes.join('\n')
  );
  const [fxRate, setFxRate] = useState(initialFxRate || 50);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const allowed = allowedGroups
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const excluded = excludedGroups
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const subs = subscriptionCodes
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      try {
        await updateCatalogConfigAction({
          allowedItemGroups: allowed,
          excludedItemGroups: excluded,
          subscriptionPackageItemCodes: subs,
        });

        // Also update FX rate if modified
        if (fxRate > 0 && fxRate !== initialFxRate) {
          await updateClinicDefaultsAction({
            fxRateEgpToUsd: Number(fxRate),
          });
        }

        setFeedback({
          type: 'success',
          message: 'تم تحديث إعدادات تصنيف الخدمات وحزم الاشتراكات بنجاح!',
        });
      } catch (err: unknown) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'فشل تحديث الإعدادات.',
        });
      }
    });
  };

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600" />
              <span>إدارة تصنيفات وفلترة خدمات العيادة (Item Groups)</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              تحديد مجموعات الأصناف المسموح بعرضها في شاشات الحجز والاستقبال واستبعاد أصناف التجارب والعيادات الأخرى.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">
                المجموعات الطبية المسموحة (Allowed Groups)
              </label>
              <p className="text-[11px] text-slate-400">سجل كل مجموعة في سطر منفصل</p>
              <textarea
                value={allowedGroups}
                onChange={(e) => setAllowedGroups(e.target.value)}
                rows={5}
                className="w-full text-xs font-mono p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50"
                dir="auto"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">
                المجموعات المستبعدة (Excluded Groups)
              </label>
              <p className="text-[11px] text-slate-400">استبعاد منتجات المتجر، الأسنان، القلب وغيرها</p>
              <textarea
                value={excludedGroups}
                onChange={(e) => setExcludedGroups(e.target.value)}
                rows={5}
                className="w-full text-xs font-mono p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50"
                dir="auto"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">
                أكواد باقات المتابعة والاشتراكات (Subscription Packages)
              </label>
              <p className="text-[11px] text-slate-400">أكواد الأصناف المغطاة باشتراك ولا يتم تسجيل مبلغ مدفوع لها</p>
              <textarea
                value={subscriptionCodes}
                onChange={(e) => setSubscriptionCodes(e.target.value)}
                rows={4}
                className="w-full text-xs font-mono p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50"
                dir="ltr"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">
                سعر صرف الدولار مقابل الجنيه (FX Rate EGP to USD)
              </label>
              <p className="text-[11px] text-slate-400">يستخدم لتحويل أسعار الكشوفات والخدمات بالدولار للعملاء الدوليين</p>
              <input
                type="number"
                min="1"
                step="1"
                value={fxRate}
                onChange={(e) => setFxRate(Number(e.target.value))}
                className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50"
                dir="ltr"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              disabled={isPending}
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 text-xs rounded-xl px-5 py-2.5 h-auto shadow-sm"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ إعدادات الفلترة والتصنيف</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
