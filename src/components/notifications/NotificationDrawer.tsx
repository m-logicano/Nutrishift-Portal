'use client';

import React, { useState } from 'react';
import type { InAppNotificationDTO } from '../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NotificationItem } from './NotificationItem';
import { Bell, CheckCheck, X } from 'lucide-react';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: InAppNotificationDTO[];
  unreadCount: number;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDismiss: (id: string) => void;
  onNavigate?: (url: string) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onDismiss,
  onNavigate,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!isOpen) return null;

  const displayedNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-background h-full shadow-2xl flex flex-col border-s border-border">
        {/* Drawer Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-base text-foreground">
              {NOTIFICATIONS_COPY_AR.drawer.title}
            </h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-semibold bg-primary/10 text-primary rounded-full">
                {unreadCount}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Tabs & Bulk Actions */}
        <div className="px-4 py-2 border-b border-border/60 bg-muted/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {NOTIFICATIONS_COPY_AR.drawer.allTab} ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 text-xs rounded-full font-medium transition-colors ${
                filter === 'unread'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {NOTIFICATIONS_COPY_AR.drawer.unreadTab} ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllAsRead}
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-semibold"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              {NOTIFICATIONS_COPY_AR.drawer.markAllAsRead}
            </button>
          )}
        </div>

        {/* Notifications Scroll List */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/40">
          {displayedNotifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                <Bell className="w-6 h-6 opacity-40" />
              </div>
              <p className="font-semibold text-sm text-foreground">
                {NOTIFICATIONS_COPY_AR.drawer.emptyTitle}
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                {NOTIFICATIONS_COPY_AR.drawer.emptyDescription}
              </p>
            </div>
          ) : (
            displayedNotifications.map((notif) => (
              <NotificationItem
                key={notif.id}
                notification={notif}
                onMarkAsRead={onMarkAsRead}
                onDismiss={onDismiss}
                onActionClick={(url) => {
                  onClose();
                  onNavigate?.(url);
                }}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};
