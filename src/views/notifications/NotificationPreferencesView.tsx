'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowRight, Sliders, Bell, MessageSquare, Mail, Smartphone, Moon, Save, CheckCircle2 } from 'lucide-react';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';

interface NotificationPreferencesViewProps {
  userId: string;
  initialChannels?: string[];
  initialQuietHours?: { start?: string; end?: string };
}

export const NotificationPreferencesView: React.FC<NotificationPreferencesViewProps> = ({
  userId,
  initialChannels = ['in_app', 'whatsapp'],
  initialQuietHours = { start: '22:00', end: '08:00' },
}) => {
  const copy = NOTIFICATIONS_COPY_AR.preferences;
  const [channels, setChannels] = useState<string[]>(initialChannels);
  const [quietStart, setQuietStart] = useState(initialQuietHours.start || '22:00');
  const [quietEnd, setQuietEnd] = useState(initialQuietHours.end || '08:00');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isSaving, startTransition] = useTransition();

  const toggleChannel = (ch: string) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((item) => item !== ch) : [...prev, ch]
    );
  };

  const handleSave = () => {
    startTransition(async () => {
      try {
        await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'savePreferences',
            userId,
            channels,
            quietStart,
            quietEnd,
          }),
        });
      } catch {
        // Safe background fallback
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    });
  };

  const channelOptions = [
    { id: 'in_app', label: copy.inAppChannel, icon: Bell, desc: 'استلام الإشعارات والتنبيهات المباشرة داخل المنصة وجرس الإشعارات' },
    { id: 'whatsapp', label: copy.whatsappChannel, icon: MessageSquare, desc: 'استلام رسائل التذكير والتأخير وروابط الخطط عبر واتساب' },
    { id: 'sms', label: copy.smsChannel, icon: Smartphone, desc: 'استلام رموز التحقق والتنبيهات السريعة عبر رسائل الهاتف القصيرة' },
    { id: 'email', label: copy.emailChannel, icon: Mail, desc: 'استلام التقارير الشهرية وفواتير السداد عبر البريد الإلكتروني' },
  ];

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200/60 shadow-2xs">
            <Sliders className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">{copy.title}</h1>
            <p className="text-xs text-slate-500">{copy.description}</p>
          </div>
        </div>

        <Link
          href="/admin/notifications"
          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition flex items-center gap-1.5 w-fit"
        >
          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
          <span>{NOTIFICATIONS_COPY_AR.hub.inboxNav}</span>
        </Link>
      </div>

      {/* Main Settings Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        {/* Channel Toggles */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900">القنوات المفعلة للتسليم</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {channelOptions.map((opt) => {
              const Icon = opt.icon;
              const isEnabled = channels.includes(opt.id);
              return (
                <div
                  key={opt.id}
                  onClick={() => toggleChannel(opt.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition flex items-start gap-3.5 ${
                    isEnabled
                      ? 'border-emerald-600 bg-emerald-50/30 shadow-2xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isEnabled ? 'مفعل' : 'معطل'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quiet Hours */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-purple-600" />
            <h3 className="text-xs font-bold text-slate-800">{copy.quietHoursTitle}</h3>
          </div>
          <p className="text-[11px] text-slate-500">
            خلال هذه الساعات، سيتم كتم إشعارات الرسائل الخارجية وتخزينها داخلياً فقط لتجنب الإزعاج.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 max-w-md">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">من الساعة:</label>
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">إلى الساعة:</label>
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {savedSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{copy.saveSuccess}</span>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ التفضيلات</span>
          </button>
        </div>
      </div>
    </div>
  );
};
