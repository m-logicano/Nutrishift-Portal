'use client';

import React, { useState, useTransition } from 'react';
import { updatePractitionerPricingAction } from '@/actions/admin';
import type { PractitionerConfig } from '@/modules/admin/clinic-settings';
import type { CatalogItem } from '@/modules/catalog/types';
import { DollarSign, Save, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface Props {
  practitioners: PractitionerConfig[];
  catalogItems: CatalogItem[];
  initialPricing: Record<string, Record<string, { rateEgp?: number; durationMinutes?: number }>>;
}

export function PractitionerPricingPanel({
  practitioners,
  catalogItems,
  initialPricing,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [selectedPractitionerId, setSelectedPractitionerId] = useState<string>(
    practitioners[0]?.id || ''
  );

  // Deep clone initial pricing state
  const [pricingState, setPricingState] = useState<
    Record<string, Record<string, { rateEgp?: number; durationMinutes?: number }>>
  >(initialPricing || {});

  const handlePriceChange = (itemCode: string, field: 'rateEgp' | 'durationMinutes', val: string) => {
    setPricingState((prev) => {
      const docOverrides = { ...(prev[selectedPractitionerId] || {}) };
      const current = { ...(docOverrides[itemCode] || {}) };

      if (val === '') {
        delete current[field];
      } else {
        current[field] = Number(val);
      }

      if (current.rateEgp === undefined && current.durationMinutes === undefined) {
        delete docOverrides[itemCode];
      } else {
        docOverrides[itemCode] = current;
      }

      return {
        ...prev,
        [selectedPractitionerId]: docOverrides,
      };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      try {
        await updatePractitionerPricingAction(pricingState);
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث تخصيصات أسعار ومدة الكشف للأطباء بنجاح!',
        });
      } catch (err: unknown) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'فشل حفظ تخصيصات الأسعار.',
        });
      }
    });
  };

  const currentDoctorOverrides = pricingState[selectedPractitionerId] || {};

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-amber-600" />
              <span>تخصيص أسعار ومدة الكشف حسب الطبيب (Practitioner Item Overrides)</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              تحديد أسعار أو مدة استثنائية لطبيب معين لخدمة محددة. ترك الحقل فارغاً يعني استخدام السعر/المدة الافتراضية للخدمة.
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

        {/* Doctor Select Tabs */}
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

        {/* Overrides Table */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50/90 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3 text-right">الخدمة الطبية</th>
                  <th className="p-3 text-right">كود الصنف</th>
                  <th className="p-3 text-right">السعر الافتراضي</th>
                  <th className="p-3 text-right">السعر المخصص (ج.م)</th>
                  <th className="p-3 text-right">المدة الافتراضية</th>
                  <th className="p-3 text-right">المدة المخصصة (دقيقة)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {catalogItems.map((item) => {
                  const ovr = currentDoctorOverrides[item.item_code] || {};
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-3 font-semibold text-slate-800">{item.item_name}</td>
                      <td className="p-3 font-mono text-[11px] text-slate-400" dir="ltr">
                        {item.item_code}
                      </td>
                      <td className="p-3 text-slate-600">
                        {item.standard_rate_egp} ج.م
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          placeholder={`${item.standard_rate_egp}`}
                          value={ovr.rateEgp ?? ''}
                          onChange={(e) =>
                            handlePriceChange(item.item_code, 'rateEgp', e.target.value)
                          }
                          className="w-24 text-xs font-mono p-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 bg-slate-50/40 text-center"
                          dir="ltr"
                        />
                      </td>
                      <td className="p-3 text-slate-600">
                        {item.duration_minutes} د
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          placeholder={`${item.duration_minutes}`}
                          value={ovr.durationMinutes ?? ''}
                          onChange={(e) =>
                            handlePriceChange(item.item_code, 'durationMinutes', e.target.value)
                          }
                          className="w-20 text-xs font-mono p-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 bg-slate-50/40 text-center"
                          dir="ltr"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              disabled={isPending}
              className="bg-amber-600 hover:bg-amber-700 text-white gap-2 text-xs rounded-xl px-5 py-2.5 h-auto shadow-sm"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ أسعار ومدة الكشف للأطباء</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
