'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { Send, AlertCircle, CheckCircle2, Link2, Bell } from 'lucide-react';
import { CohortFilterSelector } from './CohortFilterSelector';
import type { CohortFilterCriteria, SendBroadcastInput } from '@/modules/notifications/domain/broadcast.types';
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationPriority,
} from '@/config/notifications';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { estimateAudienceAction, sendNotificationBroadcastAction } from '@/actions/notifications';
import { useRouter } from 'next/navigation';

interface NotificationBroadcastFormProps {
  tenantId?: string;
  senderUserId?: string;
  onSuccess?: (broadcastId: string) => void;
}

export const NotificationBroadcastForm: React.FC<NotificationBroadcastFormProps> = ({
  tenantId = 'nutrishift',
  senderUserId = 'admin',
  onSuccess,
}) => {
  const router = useRouter();
  const copy = NOTIFICATIONS_COPY_AR.broadcast;

  const [criteria, setCriteria] = useState<CohortFilterCriteria>({
    audienceType: 'active_subscribers',
  });
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('general');
  const [priority, setPriority] = useState<NotificationPriority>('normal');
  const [actionUrl, setActionUrl] = useState('');

  const [estimatedCount, setEstimatedCount] = useState<number | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [isSubmitting, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Re-estimate audience size on criteria change (debounced)
  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      if (!active) return;
      setIsEstimating(true);
      try {
        const res = await estimateAudienceAction(tenantId, criteria);
        if (active) {
          setEstimatedCount(res.estimatedCount);
        }
      } finally {
        if (active) {
          setIsEstimating(false);
        }
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tenantId, criteria]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!title.trim() || title.trim().length < 3) {
      setErrorMsg('يرجى إدخال عنوان للإشعار (3 أحرف على الأقل).');
      return;
    }
    if (!message.trim() || message.trim().length < 5) {
      setErrorMsg('يرجى إدخال نص الإشعار (5 أحرف على الأقل).');
      return;
    }

    startTransition(async () => {
      try {
        const payload: SendBroadcastInput = {
          tenantId,
          senderUserId,
          title: title.trim(),
          message: message.trim(),
          category,
          priority,
          actionUrl: actionUrl.trim() || null,
          criteria,
        };

        const res = await sendNotificationBroadcastAction(payload);
        if (res.success) {
          setSuccessMsg(copy.successAlert.replace('{count}', String(res.recipientsCount)));
          if (onSuccess) {
            onSuccess(res.broadcastId);
          } else {
            // Navigate to sent ledger after short delay
            setTimeout(() => {
              router.push('/admin/notifications/sent');
            }, 1200);
          }
        }
      } catch (err) {
        setErrorMsg((err as Error).message || 'حدث خطأ أثناء إرسال الإشعار.');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" dir="rtl">
      {/* 1. Recipient Characteristic Filter Studio */}
      <CohortFilterSelector
        criteria={criteria}
        onChange={setCriteria}
        estimatedCount={estimatedCount}
        isEstimating={isEstimating}
      />

      {/* 2. Notification Message Composer */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">{copy.composerSection}</h3>
            <p className="text-xs text-slate-500">صياغة محتوى التنبيه التفاعلي داخل المنصة</p>
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">{copy.titleLabel}</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={copy.titlePlaceholder}
            className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 bg-white"
            required
          />
        </div>

        {/* Body */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">{copy.bodyLabel}</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={copy.bodyPlaceholder}
            rows={4}
            className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 bg-white"
            required
          />
        </div>

        {/* Category & Priority Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">{copy.categoryLabel}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NotificationCategory)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            >
              {NOTIFICATION_CATEGORIES.map((catKey) => (
                <option key={catKey} value={catKey}>
                  {NOTIFICATIONS_COPY_AR.categories[catKey]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">{copy.priorityLabel}</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as NotificationPriority)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            >
              <option value="normal">{copy.normalPriority}</option>
              <option value="high">{copy.highPriority}</option>
              <option value="urgent">{copy.urgentPriority}</option>
              <option value="low">{copy.lowPriority}</option>
            </select>
          </div>
        </div>

        {/* Action URL Deep Link */}
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            <span className="flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-slate-400" />
              {copy.actionUrlLabel}
            </span>
          </label>
          <input
            type="text"
            value={actionUrl}
            onChange={(e) => setActionUrl(e.target.value)}
            placeholder={copy.actionUrlPlaceholder}
            className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 bg-white"
          />
          <p className="text-[11px] text-slate-400 mt-1">{copy.actionUrlHelp}</p>
        </div>
      </div>

      {/* 3. Feedback Messages */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 4. Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={isSubmitting || (estimatedCount !== null && estimatedCount === 0)}
          className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm hover:shadow transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>{copy.submittingBtn}</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>{copy.submitBtn}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
