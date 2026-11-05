'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Bell } from 'lucide-react';
import { NotificationDrawer } from './NotificationDrawer';
import type { InAppNotificationDTO } from '../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NOTIFICATION_CONFIG } from '@/config/notifications';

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

  // Real-time Server-Sent Events (SSE) Listener
  useEffect(() => {
    if (!userId) return;

    const eventSource = new EventSource(`/api/notifications/stream?userId=${encodeURIComponent(userId)}`);

    eventSource.addEventListener('connected', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Safe json parse
      }
    });

    eventSource.addEventListener('NOTIFICATION_RECEIVED', (e) => {
      try {
        const newNotif = JSON.parse(e.data) as InAppNotificationDTO;
        setNotifications((prev) => [newNotif, ...prev]);
      } catch {
        // Safe json parse
      }
    });

    eventSource.addEventListener('UNREAD_COUNT_CHANGED', (e) => {
      try {
        const payload = JSON.parse(e.data) as { count: number };
        setUnreadCount(payload.count);
      } catch {
        // Safe json parse
      }
    });

    return () => {
      eventSource.close();
    };
  }, [userId]);

  const handleMarkAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markAsRead', notificationId: id, userId }),
      });
    } catch {
      // Background action
    }
  }, [userId]);

  const handleMarkAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markAllAsRead', userId }),
      });
    } catch {
      // Background action
    }
  }, [userId]);

  const handleDismiss = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));

    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss', notificationId: id, userId }),
      });
    } catch {
      // Background action
    }
  }, [userId]);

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
