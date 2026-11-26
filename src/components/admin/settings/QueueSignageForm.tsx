'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { updateQueueDisplayAction } from '@/actions/admin';
import type {
  ClinicDefaults,
  QueueTimingSettings,
  PublicQueueDisplaySettings,
  PublicQueueAnnouncement,
  PublicQueueAnnouncementCategory,
} from '@/modules/admin/clinic-settings.types';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
  Tv,
  Timer,
  Sparkles,
  ArrowLeft,
  Plus,
  Trash2,
  Megaphone,
  FileText,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

interface Props {
  initialDefaults: ClinicDefaults;
}

const CATEGORY_LABELS: Record<PublicQueueAnnouncementCategory, { label: string; badgeVariant: 'secondary' | 'gold' | 'destructive' | 'outline' }> = {
  guideline: { label: 'إرشاد عام', badgeVariant: 'secondary' },
  medical: { label: 'طبي / تمريض', badgeVariant: 'outline' },
  schedule: { label: 'مواعيد ودوام', badgeVariant: 'gold' },
  urgent: { label: 'تنبيه عاجل', badgeVariant: 'destructive' },
  general: { label: 'عام', badgeVariant: 'secondary' },
};

export function QueueSignageForm({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Timing Settings
  const [timing, setTiming] = useState<QueueTimingSettings>(
    initialDefaults.queueTimingSettings || {
      projectionWindowRank: 4,
      delayThresholdMinutes: 10,
      turnaroundBufferMinutes: 2,
      enableAdaptivePacing: true,
      minCompletedSamplesForPacing: 2,
      maxPacingDurationMinutes: 90,
      minPacingDurationMinutes: 5,
    }
  );

  // Display & Announcements Settings
  const [display, setDisplay] = useState<PublicQueueDisplaySettings>(
    initialDefaults.publicQueueDisplaySettings || {
      marqueeTitle: 'تنبيهات العيادة:',
      marqueeSpeedSeconds: 25,
      announcements: [],
      publicViewNotes: [],
    }
  );

  // New announcement draft input
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<PublicQueueAnnouncementCategory>('guideline');

  // New public note draft input
  const [newNote, setNewNote] = useState('');

  const handleAddAnnouncement = () => {
    if (!newText.trim()) return;
    const newAnn: PublicQueueAnnouncement = {
      id: `ann-${Date.now()}`,
      text: newText.trim(),
      category: newCategory,
      active: true,
      priority: display.announcements.length + 1,
    };
    setDisplay((prev) => ({
      ...prev,
      announcements: [...prev.announcements, newAnn],
    }));
    setNewText('');
  };

  const handleToggleAnnouncement = (id: string, active: boolean) => {
    setDisplay((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === id ? { ...a, active } : a)),
    }));
  };

  const handleDeleteAnnouncement = (id: string) => {
    setDisplay((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
  };

  const handleAddNote = () => {
    if (!newNote.trim()) return;
    setDisplay((prev) => ({
      ...prev,
      publicViewNotes: [...prev.publicViewNotes, newNote.trim()],
    }));
    setNewNote('');
  };

  const handleDeleteNote = (index: number) => {
    setDisplay((prev) => ({
      ...prev,
      publicViewNotes: prev.publicViewNotes.filter((_, i) => i !== index),
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateQueueDisplayAction(timing, display);

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث إعدادات صالة الانتظار وتنبيهات الشاشة بنجاح!',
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

      {/* 1. TV Screen Quick Access Banner */}
      <Card className="border-indigo-200 bg-indigo-50/20">
        <CardHeader className="pb-3 border-b border-indigo-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                <Tv className="w-5 h-5 text-indigo-600" />
                <span>شاشة تلفزيون صالة الانتظار الرقمية (Live TV Signage)</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1">
                تُعرض هذه الشاشة على تلفزيونات صالة الانتظار وتبث أرقام النداء التلقائية والتنبيهات المباشرة.
              </CardDescription>
            </div>
            <Button
              variant="default"
              asChild
              size="sm"
              className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs shrink-0"
            >
              <Link href="/display/queue?clinic=all" target="_blank">
                <Tv className="w-4 h-4" />
                <span>{SETTINGS_COPY.queueDisplay.openTvButton}</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* 2. Queue Timing & Telemetry Parameters */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Timer className="w-5 h-5 text-emerald-600" />
              <span>{SETTINGS_COPY.queueDisplay.timingTitle}</span>
            </CardTitle>
            <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-xs w-fit">
              <Sparkles className="w-3 h-3 ml-1 text-emerald-600" />
              Adaptive Telemetry Engine
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-500 mt-1">
            معايير التنبؤ الدقيق بموعد الكشف، ونطاق شارة التأخير، والفاصل الإجرائي بين المراجعين.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.queueDisplay.projectionWindowRank}
              </label>
              <Input
                type="number"
                min={1}
                max={20}
                required
                value={timing.projectionWindowRank}
                onChange={(e) =>
                  setTiming((prev) => ({ ...prev, projectionWindowRank: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">الترتيب الذي تُعرض فيه بطاقة الموعد المتوقع المؤكد.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.queueDisplay.delayThreshold}
              </label>
              <Input
                type="number"
                min={1}
                max={120}
                required
                value={timing.delayThresholdMinutes}
                onChange={(e) =>
                  setTiming((prev) => ({ ...prev, delayThresholdMinutes: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">فارق التأخير بالدقائق لإظهار شارة التنبيه البرتقالية.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.queueDisplay.turnaroundBuffer}
              </label>
              <Input
                type="number"
                min={0}
                max={30}
                required
                value={timing.turnaroundBufferMinutes}
                onChange={(e) =>
                  setTiming((prev) => ({ ...prev, turnaroundBufferMinutes: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">وقت تجهيز الغرفة والتعقيم بين المراجعين.</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-800">
                  {SETTINGS_COPY.queueDisplay.adaptivePacingTitle}
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  تعديل المدد التقديرية آلياً بناءً على سرعة الطبيب الفعلية في الكشوفات السابقة اليوم.
                </p>
              </div>
              <Switch
                checked={timing.enableAdaptivePacing}
                onCheckedChange={(checked) =>
                  setTiming((prev) => ({ ...prev, enableAdaptivePacing: checked }))
                }
              />
            </div>

            {timing.enableAdaptivePacing && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    {SETTINGS_COPY.queueDisplay.minSamples}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={timing.minCompletedSamplesForPacing}
                    onChange={(e) =>
                      setTiming((prev) => ({
                        ...prev,
                        minCompletedSamplesForPacing: Number(e.target.value),
                      }))
                    }
                  />
                  <p className="text-[11px] text-slate-400">الكشوفات المطلوبة لبدء التقدير الذكي.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    {SETTINGS_COPY.queueDisplay.minDuration}
                  </label>
                  <Input
                    type="number"
                    min={5}
                    max={30}
                    value={timing.minPacingDurationMinutes}
                    onChange={(e) =>
                      setTiming((prev) => ({
                        ...prev,
                        minPacingDurationMinutes: Number(e.target.value),
                      }))
                    }
                  />
                  <p className="text-[11px] text-slate-400">استبعاد أخطاء الإغلاق السريع الشاذة.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    {SETTINGS_COPY.queueDisplay.maxDuration}
                  </label>
                  <Input
                    type="number"
                    min={30}
                    max={180}
                    value={timing.maxPacingDurationMinutes}
                    onChange={(e) =>
                      setTiming((prev) => ({
                        ...prev,
                        maxPacingDurationMinutes: Number(e.target.value),
                      }))
                    }
                  />
                  <p className="text-[11px] text-slate-400">عزل الكشوفات الشاذة شديدة الطول.</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Live Marquee Ticker & Announcements Management */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-blue-600" />
            <span>{SETTINGS_COPY.queueDisplay.announcementsTitle}</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            إدارة شريط التنبيهات المباشر المتحرك في أسفل شاشة التلفزيون الموجه للمراجعين في صالة الانتظار.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.queueDisplay.marqueeTitle}
              </label>
              <Input
                type="text"
                required
                value={display.marqueeTitle}
                onChange={(e) =>
                  setDisplay((prev) => ({ ...prev, marqueeTitle: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.queueDisplay.marqueeSpeed}
              </label>
              <Input
                type="number"
                min={5}
                max={120}
                required
                value={display.marqueeSpeedSeconds}
                onChange={(e) =>
                  setDisplay((prev) => ({ ...prev, marqueeSpeedSeconds: Number(e.target.value) }))
                }
              />
            </div>
          </div>

          {/* Add Announcement Row */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-purple-600" />
              <span>{SETTINGS_COPY.queueDisplay.addAnnouncement}</span>
            </h4>
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                type="text"
                placeholder="نص التنبيه أو الإرشاد المطلوب عرضه..."
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                className="flex-1 bg-white"
              />
              <select
                className="h-9 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs text-slate-800 shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as PublicQueueAnnouncementCategory)
                }
              >
                <option value="guideline">إرشاد عام</option>
                <option value="medical">طبي / تمريض</option>
                <option value="schedule">مواعيد ودوام</option>
                <option value="urgent">تنبيه عاجل</option>
              </select>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleAddAnnouncement}
                disabled={!newText.trim()}
                className="gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة للشريط</span>
              </Button>
            </div>
          </div>

          {/* Announcements Table */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-700">التنبيهات المجدولة حالياً:</h4>
            {display.announcements.length === 0 ? (
              <p className="text-xs text-slate-400 italic">لا توجد تنبيهات نشطة حالياً للشريط المتحرك.</p>
            ) : (
              <div className="space-y-2">
                {display.announcements.map((ann) => {
                  const catInfo = CATEGORY_LABELS[ann.category] || CATEGORY_LABELS.general;
                  return (
                    <div
                      key={ann.id}
                      className={`flex items-center justify-between p-3 rounded-lg border text-xs gap-3 ${
                        ann.active ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200/60 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <Badge variant={catInfo.badgeVariant} className="text-[10px] shrink-0">
                          {catInfo.label}
                        </Badge>
                        <span className="text-slate-800 truncate font-medium">{ann.text}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-500">
                          <span>{ann.active ? 'نشط' : 'معطل'}</span>
                          <Switch
                            checked={ann.active}
                            onCheckedChange={(checked) => handleToggleAnnouncement(ann.id, checked)}
                          />
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          className="w-7 h-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4. Public Waiting Room Notes */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-600" />
            <span>{SETTINGS_COPY.queueDisplay.publicNotesTitle}</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            التعليمات العامة المعروضة في شاشات المراجعين وعند استلام أرقام الطابور.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder="إضافة تعليمات أو ملاحظة جديدة لصالة الانتظار..."
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddNote}
              disabled={!newNote.trim()}
              className="gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة ملاحظة</span>
            </Button>
          </div>

          <div className="space-y-1.5">
            {display.publicViewNotes.map((note, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">
                    {index + 1}
                  </span>
                  <span className="text-slate-800">{note}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteNote(index)}
                  className="w-6 h-6 text-red-500 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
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
              <span>{SETTINGS_COPY.queueDisplay.saveButton}</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
