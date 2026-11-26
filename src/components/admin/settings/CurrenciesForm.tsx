'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { updateCurrencySettingsAction } from '@/actions/admin';
import type { ClinicDefaults, CurrencySettings } from '@/modules/admin/clinic-settings.types';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
  Coins,
  ArrowRightLeft,
  ArrowLeft,
  Package2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Props {
  initialDefaults: ClinicDefaults;
}

const CURRENCY_DETAILS: Record<string, { nameAr: string; symbol: string }> = {
  USD: { nameAr: 'دولار أمريكي', symbol: '$' },
  SAR: { nameAr: 'ريال سعودي', symbol: 'ر.س' },
  AED: { nameAr: 'درهم إماراتي', symbol: 'د.إ' },
  EUR: { nameAr: 'يورو أوروبي', symbol: '€' },
};

export function CurrenciesForm({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [settings, setSettings] = useState<CurrencySettings>(
    initialDefaults.currencySettings || {
      baseCurrency: initialDefaults.defaultCurrency || 'EGP',
      supportedCurrencies: ['EGP', 'USD', 'SAR', 'AED', 'EUR'],
      fxRates: {
        USD: initialDefaults.fxRateEgpToUsd || 50.0,
        SAR: 13.33,
        AED: 13.61,
        EUR: 54.5,
      },
      decimalPrecision: 2,
    }
  );

  const handleRateChange = (currency: string, value: number) => {
    setSettings((prev) => ({
      ...prev,
      fxRates: {
        ...prev.fxRates,
        [currency]: value,
      },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateCurrencySettingsAction(settings);

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث إعدادات العملات وأسعار الصرف بنجاح!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || SETTINGS_COPY.saveError,
        });
      }
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Base Currency Status */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-600" />
              <span>{SETTINGS_COPY.currencies.baseCurrency}</span>
            </CardTitle>
            <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-xs w-fit">
              ERPNext Company Sync
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-500 mt-1">
            العملة القانونية المعتمدة لدفاتر الحسابات والفواتير الضريبية المسجلة في ERPNext.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">رمز العملة الأساسية (ISO Code)</label>
              <Input
                type="text"
                disabled
                value={settings.baseCurrency}
                className="bg-slate-50 font-bold text-slate-900"
              />
              <p className="text-[11px] text-slate-400">تتطابق تلقائياً مع وثيقة الشركة في ERPNext.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">{SETTINGS_COPY.currencies.decimalPrecision}</label>
              <Input
                type="number"
                min={0}
                max={4}
                required
                value={settings.decimalPrecision}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, decimalPrecision: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">عدد الأرقام بعد الفاصلة العشرية في المبالغ والفواتير.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Foreign Exchange Rates Matrix */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-purple-600" />
            <span>{SETTINGS_COPY.currencies.fxRatesTitle}</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            سعر صرف 1 وحدة من العملة الأجنبية مقومة بالجنيه المصري ({settings.baseCurrency}) للتحويل والدفع الإلكتروني.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(CURRENCY_DETAILS).map(([curr, info]) => {
              const currentRate = settings.fxRates[curr] ?? 1.0;
              return (
                <div key={curr} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[10px] font-bold">
                        {info.symbol}
                      </span>
                      <span>{curr}</span>
                    </span>
                    <span className="text-[11px] text-slate-500">{info.nameAr}</span>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-600 font-medium">
                      1 {curr} = (بالـ {settings.baseCurrency})
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={currentRate}
                      onChange={(e) => handleRateChange(curr, Number(e.target.value))}
                      className="bg-white font-mono text-xs font-semibold"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 3. Catalog Pricing & Packages Link Card */}
      <Card className="border-purple-200 bg-purple-50/20">
        <CardHeader className="pb-3 border-b border-purple-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                <Package2 className="w-5 h-5 text-purple-600" />
                <span>دليل تسعير الخدمات والباقات العلاجية</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1">
                تُدار أسعار الخدمات الطبية، باقات الاشتراكات، واستثناءات أسعار الأطباء في شاشات الكتالوج المتخصصة.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              asChild
              size="sm"
              className="gap-1.5 border-purple-200 text-purple-700 hover:bg-purple-50 shadow-2xs shrink-0"
            >
              <Link href="/admin/catalog/services">
                <Package2 className="w-4 h-4" />
                <span>الانتقال لكتالوج الخدمات</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Save Action */}
      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          variant="default"
          disabled={isPending}
          className="gap-2 font-bold px-8 h-11 shadow-xs"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري الحفظ في ERPNext...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{SETTINGS_COPY.currencies.saveButton}</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
