'use client';

import React from 'react';
import type { InAppNotificationDTO } from '../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { Clock, Check, X, ExternalLink, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';

interface NotificationItemProps {
  notification: InAppNotificationDTO;
  onMarkAsRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onActionClick?: (url: string) => void;
}

export const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onMarkAsRead,
  onDismiss,
  onActionClick,
}) => {
  const isUrgent = notification.priority === 'urgent' || notification.priority === 'high';

  return (
    <div
      className={`p-4 border-b border-border/60 transition-colors relative flex gap-3 ${
        notification.isRead ? 'bg-background opacity-85' : 'bg-primary/5 font-medium'
      }`}
    >
      {/* Priority & Category Icon */}
      <div className="mt-1 shrink-0">
        {isUrgent ? (
          <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4" />
          </div>
        ) : notification.category === 'billing' ? (
          <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 flex items-center justify-center">
            <Info className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold truncate text-foreground">
            {notification.title}
          </h4>
          <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
            <Clock className="w-3 h-3" />
            {notification.createdAt.split(' ')[1]?.substring(0, 5) || 'الآن'}
          </span>
        </div>

        <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
          {notification.message}
        </p>

        {/* Action Button & Controls */}
        <div className="mt-3 flex items-center justify-between gap-2">
          {notification.actionUrl ? (
            <button
              type="button"
              onClick={() => onActionClick?.(notification.actionUrl!)}
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {NOTIFICATIONS_COPY_AR.item.openAction}
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-1">
            {!notification.isRead && (
              <button
                type="button"
                onClick={() => onMarkAsRead(notification.id)}
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground text-xs"
                title={NOTIFICATIONS_COPY_AR.item.markAsRead}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(notification.id)}
              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-red-500 text-xs"
              title={NOTIFICATIONS_COPY_AR.item.dismiss}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
