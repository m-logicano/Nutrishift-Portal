'use client';

import React, { useState, useTransition } from 'react';
import { X, Plus, Trash2, CheckCircle2, AlertCircle, Settings, Volume2 } from 'lucide-react';
import { updatePublicQueueDisplaySettingsAction } from '@/actions/queue-display';
import type { PublicQueueDisplaySettings, PublicQueueAnnouncement, PublicQueueAnnouncementCategory } from '@/modules/admin/clinic-settings.types';

interface CustomizeQueueNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSettings?: Partial<PublicQueueDisplaySettings>;
  onSaved?: (updated: PublicQueueDisplaySettings) => void;
  theme?: 'dark' | 'light';
}

export const CustomizeQueueNotesModal: React.FC<CustomizeQueueNotesModalProps> = ({
  isOpen,
  onClose,
  initialSettings,
  onSaved,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [marqueeTitle, setMarqueeTitle] = useState(
    initialSettings?.marqueeTitle || 'تنبيهات العيادة:'
  );
  const [announcements, setAnnouncements] = useState<PublicQueueAnnouncement[]>(
    initialSettings?.announcements || [
      {
        id: 'ann-1',
        text: 'يرجى من السادة المراجعين الكرام تجهيز بطاقة الهوية والتحاليل المخبرية السابقة قبل الدخول للطبيب',
        category: 'guideline',
        active: true,
        priority: 1,
      },
      {
        id: 'ann-2',
        text: 'يرجى إبقاء الهواتف في وضع الصامت داخل صالة الانتظار للحفاظ على هدوء وراحة المرضى',
        category: 'guideline',
        active: true,
        priority: 2,
      },
      {
        id: 'ann-3',
        text: 'استشارات التغذية العلاجية ومتابعة القياسات متوفرة يومياً من 9 صباحاً حتى 8 مساءً',
        category: 'schedule',
        active: true,
        priority: 3,
      },
    ]
  );
  const [newAnnouncementText, setNewAnnouncementText] = useState('');
  const [newAnnouncementCategory, setNewAnnouncementCategory] = useState<
    'general' | 'medical' | 'guideline' | 'schedule' | 'urgent'
  >('guideline');

  const [publicViewNotes, setPublicViewNotes] = useState<string[]>(
    initialSettings?.publicViewNotes || [
      'الرجاء التواجد في صالة الانتظار قبل الموعد بـ 10 دقائق لإجراء الفحوصات الأولية.',
      'في حال التأخر عن الموعد لأكثر من 15 دقيقة، سيتم إعادة جدولة الدور وفقاً للطاقة الاستيعابية.',
      'يرجى إبراز الباركود أو رقم التذكرة لموظف الاستقبال عند الدخول.',
    ]
  );
  const [newNoteText, setNewNoteText] = useState('');

  if (!isOpen) return null;

  const handleAddAnnouncement = () => {
    if (!newAnnouncementText.trim()) return;
    const newItem: PublicQueueAnnouncement = {
      id: `ann-${Date.now()}`,
      text: newAnnouncementText.trim(),
      category: newAnnouncementCategory,
      active: true,
      priority: announcements.length + 1,
    };
    setAnnouncements((prev) => [...prev, newItem]);
    setNewAnnouncementText('');
  };

  const handleToggleAnnouncement = (id: string) => {
    setAnnouncements((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  };

  const handleDeleteAnnouncement = (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  };

  const handleAddNote = () => {
    if (!newNoteText.trim()) return;
    setPublicViewNotes((prev) => [...prev, newNoteText.trim()]);
    setNewNoteText('');
  };

  const handleDeleteNote = (idx: number) => {
    setPublicViewNotes((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAll = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await updatePublicQueueDisplaySettingsAction({
        marqueeTitle,
        announcements,
        publicViewNotes,
      });

      if (res.success && res.settings) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث تنبيهات وملاحظات شاشة الانتظار بنجاح!',
        });
        onSaved?.(res.settings);
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل حفظ الإعدادات.',
        });
      }
    });
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div
        className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden transition-all ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`p-5 border-b flex items-center justify-between ${
            isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 bg-slate-50/80'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-600 font-bold">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black">
                تخصيص تنبيهات وملاحظات شاشة الانتظار (Visits-Queue Notes)
              </h3>
              <p className="text-xs text-slate-500">
                إدارة نصوص الشريط الإخباري المتحرك وقائمة تعليمات المراجعين
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1 text-xs sm:text-sm">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border flex items-center gap-2 font-bold ${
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

          {/* Section 1: Marquee Title */}
          <div className="space-y-2">
            <label className="font-extrabold text-slate-700 dark:text-slate-300 block">
              عنوان شريط التنبيهات (Marquee Title)
            </label>
            <input
              type="text"
              value={marqueeTitle}
              onChange={(e) => setMarqueeTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              placeholder="مثال: تنبيهات العيادة:"
            />
          </div>

          {/* Section 2: Marquee Announcements List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-teal-600" />
                <span>نصوص الشريط الإخباري المتحرك ({announcements.length})</span>
              </label>
              <span className="text-[11px] text-slate-400">
                يمكن تفعيل أو تعطيل التنبيهات بنقرة واحدة
              </span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto p-1">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    a.active
                      ? 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      : 'bg-slate-100/50 dark:bg-slate-900/50 border-slate-200/50 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={a.active}
                      onChange={() => handleToggleAnnouncement(a.id)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 h-4 w-4 cursor-pointer shrink-0"
                    />
                    <span className="truncate font-medium">{a.text}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {a.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(a.id)}
                      className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Announcement Row */}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newAnnouncementText}
                onChange={(e) => setNewAnnouncementText(e.target.value)}
                placeholder="أضف تنبيهاً جديداً للشريط..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select
                value={newAnnouncementCategory}
                onChange={(e) =>
                  setNewAnnouncementCategory(e.target.value as PublicQueueAnnouncementCategory)
                }
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
              >
                <option value="guideline">إرشادات</option>
                <option value="medical">طبي</option>
                <option value="schedule">مواعيد</option>
                <option value="urgent">هام</option>
                <option value="general">عام</option>
              </select>
              <button
                type="button"
                onClick={handleAddAnnouncement}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </div>
          </div>

          {/* Section 3: Visits-Queue-Public-View Notes */}
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="font-extrabold text-slate-700 dark:text-slate-300">
                ملاحظات وتعليمات صالة الانتظار (Visits-Queue Public Notes)
              </label>
              <span className="text-[11px] text-slate-400">
                تظهر في اللوحة الجانبية لشاشة التلفزيون
              </span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto p-1">
              {publicViewNotes.map((note, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3"
                >
                  <span className="font-medium text-xs sm:text-sm flex-1">{note}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(idx)}
                    className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add New Note */}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="أضف تعليمة أو ملاحظة جديدة للمراجعين..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="button"
                onClick={handleAddNote}
                className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`p-4 border-t flex items-center justify-between ${
            isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 bg-slate-50/80'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            إلغاء
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isPending}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer disabled:opacity-50"
          >
            {isPending ? 'جاري الحفظ...' : 'حفظ ونشر التعديلات ✓'}
          </button>
        </div>
      </div>
    </div>
  );
};
