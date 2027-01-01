'use client';

import React, { useState, useCallback } from 'react';
import { Bell } from 'lucide-react';
import { NotificationDrawer } from './NotificationDrawer';
import type {
  InAppFeedSummaryDTO,
  InAppNotificationDTO,
} from '@/modules/notifications/domain/contracts/in-app-stream.contract';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NOTIFICATION_CONFIG } from '@/config/notifications';
import {
  PollingStopError,
  useVisibilityPolling,
} from '@/hooks/useVisibilityPolling';

interface NotificationBellProps {
  userId: string;
  initialUnreadCount?: number;
  initialNotifications?: InAppNotificationDTO[];
  onNavigate?: (url: string) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  userId,
  initialUnreadCount = 0,
  initialNotifications = [],
  onNavigate,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [notifications, setNotifications] = useState<InAppNotificationDTO[]>(initialNotifications);

  const pollFeed = useCallback(async (signal: AbortSignal): Promise<void> => {
    const res = await fetch(
      NOTIFICATION_CONFIG.api.feed(NOTIFICATION_CONFIG.feed.defaultPageSize),
      { signal, cache: 'no-store' }
    );
    if (res.status === 401 || res.status === 403) {
      throw new PollingStopError(`Unauthorized notification feed (${res.status})`, res.status);
    }
    if (!res.ok) {
      throw new Error(`Notification feed HTTP ${res.status}`);
    }
    const feed = (await res.json()) as InAppFeedSummaryDTO;
    if (signal.aborted) return;
    if (typeof feed.unreadCount === 'number') {
      setUnreadCount(feed.unreadCount);
    }
    if (Array.isArray(feed.notifications)) {
      setNotifications(feed.notifications);
    }
  }, []);

  useVisibilityPolling({
    enabled: Boolean(userId),
    intervalMs: NOTIFICATION_CONFIG.polling.bellIntervalMs,
    maxBackoffMs: NOTIFICATION_CONFIG.polling.maxBackoffMs,
    jitterRatio: NOTIFICATION_CONFIG.polling.jitterRatio,
    immediate: true,
    label: 'NotificationBell',
    onPoll: pollFeed,
  });

  const handleMarkAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    try {
      const res = await fetch(NOTIFICATION_CONFIG.api.mutate, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markAsRead', notificationId: id }),
      });
      if (!res.ok) {
        console.error(`[NotificationBell] markAsRead failed with HTTP ${res.status}`);
      }
    } catch (err) {
      console.error('[NotificationBell] markAsRead request failed:', err);
    }
  }, []);

  const handleMarkAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      const res = await fetch(NOTIFICATION_CONFIG.api.mutate, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markAllAsRead' }),
      });
      if (!res.ok) {
        console.error(`[NotificationBell] markAllAsRead failed with HTTP ${res.status}`);
      }
    } catch (err) {
      console.error('[NotificationBell] markAllAsRead request failed:', err);
    }
  }, []);

  const handleDismiss = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));

    try {
      const res = await fetch(NOTIFICATION_CONFIG.api.mutate, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss', notificationId: id }),
      });
      if (!res.ok) {
        console.error(`[NotificationBell] dismiss failed with HTTP ${res.status}`);
      }
    } catch (err) {
      console.error('[NotificationBell] dismiss request failed:', err);
    }
  }, []);

  const displayCount =
    unreadCount > NOTIFICATION_CONFIG.feed.unreadBadgeCap
      ? `${NOTIFICATION_CONFIG.feed.unreadBadgeCap}+`
      : unreadCount;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="relative p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary/20"
        title={NOTIFICATIONS_COPY_AR.bell.tooltip}
        aria-label={NOTIFICATIONS_COPY_AR.bell.tooltip}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 end-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center animate-in zoom-in duration-200">
            {displayCount}
          </span>
        )}
      </button>

      <NotificationDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
        onDismiss={handleDismiss}
        onNavigate={onNavigate}
      />
    </>
  );
};
