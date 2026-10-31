'use client';

import React, { useState, useTransition } from 'react';
import { updatePractitionerServicesAction } from '@/actions/admin';
import type { PractitionerConfig } from '@/modules/admin/clinic-settings';
import type { CatalogItem } from '@/modules/catalog/types';
import { UserCog, Save, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface Props {
  practitioners: PractitionerConfig[];
  initialMap: Record<string, string[]>;
  availableItems: CatalogItem[];
}

export function PractitionerServicesPanel({
  practitioners,
  initialMap,
  availableItems,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // State maps practitionerId -> newline-separated codes
  const [servicesMap, setServicesMap] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const p of practitioners) {
      const list = initialMap[p.id] || [];
      init[p.id] = list.join('\n');
    }
    return init;
  });

  const handleUpdate = (practitionerId: string, val: string) => {
    setServicesMap((prev) => ({ ...prev, [practitionerId]: val }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const payload: Record<string, string[]> = {};
    for (const [id, lines] of Object.entries(servicesMap)) {
      const codes = lines
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      payload[id] = codes;
    }

    startTransition(async () => {
      try {
        await updatePractitionerServicesAction(payload);
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث ربط الأطباء بالخدمات المتاحة لكل طبيب بنجاح!',
        });
      } catch (err: unknown) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'فشل حفظ التخصيصات.',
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
              <UserCog className="w-5 h-5 text-emerald-600" />
              <span>تخصيص خدمات الأطباء (Doctor ↔ Service Mapping)</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              تحديد قائمة الخدمات التي يقدمها كل طبيب في شاشة الحجز الفوري. في حال ترك الحقل فارغاً، ستتاح جميع خدمات العيادة للطبيب.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={handleSave} className="space-y-5">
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
            {practitioners.map((doc) => (
              <div
                key={doc.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">{doc.name}</span>
                  <span className="text-[10px] text-slate-400 font-mono bg-white px-2 py-0.5 rounded border border-slate-200">
                    {doc.id}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  أكواد الخدمات المصرح بها (سطر لكل كود - فارغ = كل الخدمات):
                </p>
                <textarea
                  value={servicesMap[doc.id] ?? ''}
                  onChange={(e) => handleUpdate(doc.id, e.target.value)}
                  rows={4}
                  placeholder="new_visit&#10;1st_revisit&#10;vip_visit"
                  className="w-full text-xs font-mono p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                  dir="ltr"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              disabled={isPending}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 text-xs rounded-xl px-5 py-2.5 h-auto shadow-sm"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ ربط الخدمات بالأطباء</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
