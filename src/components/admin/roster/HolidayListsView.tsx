'use client';

import React, { useState, useTransition } from 'react';
import { Calendar, Sparkles, Plus, CheckCircle2, AlertCircle, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import {
  seedDefaultOfficialHolidaysAction,
  addCustomHolidayAction,
} from '@/modules/roster/application/holiday.action';
import type { HolidayListDoc } from '@/modules/roster/domain/roster.types';

interface HolidayListsViewProps {
  initialLists: HolidayListDoc[];
}

export function HolidayListsView({ initialLists }: HolidayListsViewProps) {
  const [lists, setLists] = useState<HolidayListDoc[]>(initialLists);
  const [expandedId, setExpandedId] = useState<string | null>(lists[0]?.id || null);
  const [newDate, setNewDate] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSeed = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await seedDefaultOfficialHolidaysAction(2026, 'Friday');
      if (res.success) {
        setFeedback({
          type: 'success',
          message: ROSTER_COPY_AR.holidays.seedSuccess.replace('{count}', String(res.seededCount || 18)),
        });
        window.location.reload();
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'حدث خطأ أثناء استيراد الإجازات الرسمية',
        });
      }
    });
  };

  const handleAddCustom = (holidayListId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate || !newDesc.trim()) return;

    setFeedback(null);
    startTransition(async () => {
      const res = await addCustomHolidayAction({
        holidayListId,
        date: newDate,
        description: newDesc.trim(),
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تمت إضافة العطلة وتحديث قائمة الإجازات بنجاح',
        });
        setLists((prev) =>
          prev.map((l) =>
            l.id === holidayListId
              ? {
                  ...l,
                  holidays: [
                    ...l.holidays,
                    {
                      date: newDate,
                      description: newDesc.trim(),
                      isOfficialNationalHoliday: false,
                    },
                  ].sort((a, b) => a.date.localeCompare(b.date)),
                  totalHolidays: l.totalHolidays + 1,
                }
              : l
          )
        );
        setNewDate('');
        setNewDesc('');
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'حدث خطأ أثناء إضافة العطلة',
        });
      }
    });
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-purple-50/80 via-white to-blue-50/80 border border-purple-100/60 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-purple-600" />
            <span>{ROSTER_COPY_AR.holidays.title}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {ROSTER_COPY_AR.holidays.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={handleSeed}
            disabled={isPending}
            className="bg-purple-600 hover:bg-purple-700 text-white gap-2 shadow-sm text-xs h-9 px-3.5"
          >
            {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{ROSTER_COPY_AR.holidays.seedBtn}</span>
          </Button>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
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

      {/* Lists */}
      {lists.length === 0 ? (
        <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
          <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-slate-700">لا توجد قوائم عطلات رسمية مسجلة بعد</h4>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            اضغط على زر استيراد الإجازات بالاعلى لإدراج كافة الإجازات الرسمية المصرية لعام 2026 بضغطة واحدة في ERPNext
          </p>
          <Button
            type="button"
            onClick={handleSeed}
            disabled={isPending}
            className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5"
          >
            {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>استيراد الإجازات الآن</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {lists.map((list) => {
            const isExpanded = expandedId === list.id;
            return (
              <div
                key={list.id}
                className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden"
              >
                {/* List Header */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : list.id)}
                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">{list.name}</h4>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>الفترة: {list.fromDate} إلى {list.toDate}</span>
                        <span>•</span>
                        <span>العطلة الأسبوعية: {list.weeklyOff === 'Friday' ? 'الجمعة' : list.weeklyOff}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-purple-200 text-purple-700 bg-purple-50">
                      {list.holidays.length} عطلة رسمية
                    </Badge>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="p-4 border-t border-slate-100 bg-slate-50/30 space-y-4">
                    {/* Add Custom Holiday Inline */}
                    <form
                      onSubmit={(e) => handleAddCustom(list.id, e)}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row gap-2.5 items-end"
                    >
                      <div className="flex-1 w-full">
                        <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                          اسم / مناسبة العطلة
                        </label>
                        <Input
                          type="text"
                          value={newDesc}
                          onChange={(e) => setNewDesc(e.target.value)}
                          placeholder="مثال: عطلة تعقيم العيادة، مناسبة سنوية"
                          className="text-xs"
                          required
                        />
                      </div>
                      <div className="w-full sm:w-44">
                        <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                          تاريخ العطلة
                        </label>
                        <Input
                          type="date"
                          value={newDate}
                          onChange={(e) => setNewDate(e.target.value)}
                          className="text-xs"
                          required
                        />
                      </div>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isPending}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 h-9 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة عطلة</span>
                      </Button>
                    </form>

                    {/* Table of Holidays */}
                    <div className="rounded-xl border border-slate-100 overflow-hidden bg-white">
                      <div className="max-h-80 overflow-y-auto">
                        <table className="w-full text-right text-xs">
                          <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-600 sticky top-0">
                            <tr>
                              <th className="py-2.5 px-3.5 font-semibold">التاريخ</th>
                              <th className="py-2.5 px-3.5 font-semibold">المناسبة</th>
                              <th className="py-2.5 px-3.5 font-semibold">النوع</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {list.holidays.map((h, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/50">
                                <td className="py-2 px-3.5 font-mono text-[11px] text-slate-600">
                                  {h.date}
                                </td>
                                <td className="py-2 px-3.5 font-medium text-slate-800">
                                  {h.description}
                                </td>
                                <td className="py-2 px-3.5">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] bg-slate-50 border-slate-200 text-slate-600"
                                  >
                                    عطلة رسمية
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
