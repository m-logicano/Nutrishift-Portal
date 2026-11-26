'use client';

import React, { useState, useTransition } from 'react';
import { Percent, Save, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { savePractitionerCommissionRulesAction } from '@/actions/financial-accruals';
import type { PractitionerConfig } from '@/modules/admin/clinic-settings.types';
import type { CatalogItem } from '@/modules/catalog/types';
import type { CommissionRule } from '@/modules/admin/domain/accruals/accrual-types';

interface Props {
  practitioners: PractitionerConfig[];
  catalogItems: CatalogItem[];
  initialRules: Record<string, CommissionRule>;
}

export function PractitionerCommissionPanel({
  practitioners,
  catalogItems,
  initialRules,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [selectedPractitionerId, setSelectedPractitionerId] = useState<string>(
    practitioners[0]?.id || ''
  );
  const [rulesState, setRulesState] = useState<Record<string, CommissionRule>>(initialRules || {});

  const currentDoctor = practitioners.find((p) => p.id === selectedPractitionerId);
  const currentRule = rulesState[selectedPractitionerId] || {
    practitionerId: selectedPractitionerId,
    practitionerName: currentDoctor?.name || selectedPractitionerId,
    defaultScheme: 'percentage',
    defaultRate: 50,
    itemOverrides: {},
    isActive: true,
    notes: null,
  };

  const handleBaseChange = (
    field: 'defaultScheme' | 'defaultRate',
    val: 'percentage' | 'fixed_fee' | number
  ) => {
    setRulesState((prev) => ({
      ...prev,
      [selectedPractitionerId]: {
        ...currentRule,
        [field]: val,
      },
    }));
  };

  const handleOverrideChange = (itemCode: string, itemName: string, scheme: string, rateStr: string) => {
    setRulesState((prev) => {
      const overrides = { ...(currentRule.itemOverrides || {}) };
      if (scheme === 'default' || rateStr === '') {
        delete overrides[itemCode];
      } else {
        overrides[itemCode] = {
          itemCode,
          itemName,
          scheme: scheme as 'percentage' | 'fixed_fee',
          rate: Number(rateStr),
        };
      }
      return {
        ...prev,
        [selectedPractitionerId]: {
          ...currentRule,
          itemOverrides: overrides,
        },
      };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await savePractitionerCommissionRulesAction(rulesState);
      if (res.success) {
        setFeedback({ type: 'success', message: 'تم حفظ وتحديث عقود ونسب عمولات الأطباء بنجاح!' });
      } else {
        setFeedback({ type: 'error', message: res.error || 'فشل حفظ عقود العمولات.' });
      }
    });
  };

  return (
    <Card className="border-slate-200 shadow-sm" dir="rtl">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Percent className="w-5 h-5 text-amber-600" />
              <span>عقود ونسب عمولات الأطباء (Practitioner Commission Contracts)</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              تحديد نسبة الطبيب الافتراضية أو المبلغ الثابت لكل كشف، مع إمكانية استثناء خدمات محددة (مثل InBody أو المتابعات).
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-5">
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

        {/* Doctor Tabs */}
        <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-100">
          {practitioners.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setSelectedPractitionerId(doc.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                selectedPractitionerId === doc.id
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              }`}
            >
              {doc.name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Base Contract Settings */}
          <div className="p-4 rounded-xl border border-amber-200/60 bg-amber-50/30 space-y-3">
            <h4 className="text-xs font-bold text-slate-900">
              النسبة الافتراضية لطبيب: {currentDoctor?.name}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">نوع العمولة</label>
                <select
                  value={currentRule.defaultScheme}
                  onChange={(e) =>
                    handleBaseChange(
                      'defaultScheme',
                      e.target.value as 'percentage' | 'fixed_fee'
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 bg-white text-xs"
                >
                  <option value="percentage">نسبة مئوية من الفاتورة (%)</option>
                  <option value="fixed_fee">مبلغ ثابت لكل كشف (ج.م)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  {currentRule.defaultScheme === 'percentage' ? 'النسبة المئوية (%)' : 'المبلغ الثابت (ج.م)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max={currentRule.defaultScheme === 'percentage' ? '100' : '10000'}
                  value={currentRule.defaultRate}
                  onChange={(e) => handleBaseChange('defaultRate', Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 bg-white text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Overrides Table */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800">تخصيصات الخدمات الطبية الاستثنائية</h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50/90 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3 text-right">الخدمة الطبية</th>
                    <th className="p-3 text-right">كود الصنف</th>
                    <th className="p-3 text-right">نظام الاستثناء</th>
                    <th className="p-3 text-right">القيمة / النسبة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {catalogItems.map((item) => {
                    const ovr = currentRule.itemOverrides?.[item.item_code];
                    const currentScheme = ovr ? ovr.scheme : 'default';
                    const currentRate = ovr ? String(ovr.rate) : '';

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-3 font-semibold text-slate-800">{item.item_name}</td>
                        <td className="p-3 font-mono text-[11px] text-slate-400" dir="ltr">
                          {item.item_code}
                        </td>
                        <td className="p-3">
                          <select
                            value={currentScheme}
                            onChange={(e) =>
                              handleOverrideChange(
                                item.item_code,
                                item.item_name,
                                e.target.value,
                                currentRate || '0'
                              )
                            }
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] bg-white"
                          >
                            <option value="default">استخدام النسبة الافتراضية</option>
                            <option value="percentage">نسبة استثنائية (%)</option>
                            <option value="fixed_fee">مبلغ ثابت استثنائي (ج.م)</option>
                          </select>
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            disabled={currentScheme === 'default'}
                            placeholder={currentScheme === 'default' ? 'الافتراضي' : 'القيمة'}
                            value={currentRate}
                            onChange={(e) =>
                              handleOverrideChange(
                                item.item_code,
                                item.item_name,
                                currentScheme,
                                e.target.value
                              )
                            }
                            className="w-24 rounded border border-slate-200 px-2 py-1 font-mono text-[11px] disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" disabled={isPending} className="bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5">
              {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>حفظ عقود العمولات المحدثة</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
