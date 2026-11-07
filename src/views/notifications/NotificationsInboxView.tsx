'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Radio, Sliders, Filter, Sparkles } from 'lucide-react';
import type { InAppNotificationDTO } from '../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NotificationItem } from '@/components/notifications/NotificationItem';
import { markNotificationReadAction, markAllNotificationsReadAction, dismissNotificationAction } from '@/actions/notifications';
import { NOTIFICATION_CATEGORIES } from '@/config/notifications';

interface NotificationsInboxViewProps {
  userId: string;
  initialNotifications: InAppNotificationDTO[];
  initialUnreadCount: number;
}

export const NotificationsInboxView: React.FC<NotificationsInboxViewProps> = ({
  userId,
  initialNotifications,
  initialUnreadCount,
}) => {
  const copy = NOTIFICATIONS_COPY_AR;
  const [notifications, setNotifications] = useState<InAppNotificationDTO[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    await markNotificationReadAction(id, userId);
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await markAllNotificationsReadAction(userId);
  };

  const handleDismiss = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await dismissNotificationAction(id, userId);
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filterMode === 'unread' && n.isRead) return false;
    if (selectedCategory !== 'all' && n.category !== selectedCategory) return false;
    return true;
  });

  return (
    <div className="space-y-6" dir="rtl">
      {/* 1. Header with Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200/60 shadow-2xs">
            <Bell className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-900">{copy.drawer.title}</h1>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-bold bg-amber-100 text-amber-900 rounded-full border border-amber-300">
                  {unreadCount} {copy.bell.unreadCountLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">متابعة كافة التنبيهات الإكلينيكية والتشغيلية الصادرة والواردة داخل المنظومة</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600" />
            <span>{copy.drawer.markAllAsRead}</span>
          </button>

          <Link
            href="/admin/notifications/broadcast"
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition flex items-center gap-1.5"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{copy.hub.broadcastNav}</span>
          </Link>

          <Link
            href="/admin/notifications/preferences"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 transition"
            title={copy.hub.prefNav}
          >
            <Sliders className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* 2. Filters & Categories Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Read / Unread Toggle */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {copy.drawer.allTab}
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('unread')}
            className={`px-3 py-1 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 ${
              filterMode === 'unread'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{copy.drawer.unreadTab}</span>
            {unreadCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1">
          <span className="text-xs text-slate-400 font-medium ml-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            <span>التصنيف:</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            الكل
          </button>
          {NOTIFICATION_CATEGORIES.map((catKey) => (
            <button
              key={catKey}
              type="button"
              onClick={() => setSelectedCategory(catKey)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition whitespace-nowrap ${
                selectedCategory === catKey
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {copy.categories[catKey]}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Notifications Feed List */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto border border-slate-100">
              <Sparkles className="w-6 h-6 text-slate-300" />
            </div>
            <h3 className="font-bold text-sm text-slate-800">{copy.drawer.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.drawer.emptyDescription}</p>
          </div>
        ) : (
          filteredNotifications.map((notif) => (
            <NotificationItem
              key={notif.id}
              notification={notif}
              onMarkAsRead={handleMarkAsRead}
              onDismiss={handleDismiss}
              onActionClick={(url: string) => window.location.assign(url)}
            />
          ))
        )}
      </div>
    </div>
  );
};
