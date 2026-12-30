'use client';

import React from 'react';
import Link from 'next/link';
import { Radio, History, ArrowRight } from 'lucide-react';
import { NotificationBroadcastForm } from '@/components/notifications/NotificationBroadcastForm';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';

interface NotificationBroadcastViewProps {
  tenantId: string;
  senderUserId?: string;
  templates?: readonly MessageTemplateDTO[];
}

export const NotificationBroadcastView: React.FC<NotificationBroadcastViewProps> = ({
  tenantId,
  senderUserId = 'admin',
  templates = [],
}) => {
  const copy = NOTIFICATIONS_COPY_AR.broadcast;

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Radio className="w-5 h-5 text-emerald-600 animate-pulse" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">{copy.pageTitle}</h1>
              <p className="text-xs text-slate-500">{copy.pageDescription}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/notifications/sent"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition flex items-center gap-1.5"
          >
            <History className="w-3.5 h-3.5 text-slate-500" />
            <span>{NOTIFICATIONS_COPY_AR.hub.sentNav}</span>
          </Link>
          <Link
            href="/admin/notifications"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
            <span>{NOTIFICATIONS_COPY_AR.hub.inboxNav}</span>
          </Link>
        </div>
      </div>

      {/* Main Broadcast Form Studio */}
      <NotificationBroadcastForm
        tenantId={tenantId}
        senderUserId={senderUserId}
        templates={templates}
      />
    </div>
  );
};
