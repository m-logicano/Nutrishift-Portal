/**
 * Centralized Notification Configuration & Invariants
 * Strictly adheres to Principle II (No Hardcoded Values)
 */

export const NOTIFICATION_CATEGORIES = [
  'appointment',
  'clinical',
  'billing',
  'system',
  'general',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];

export const NOTIFICATION_CONFIG = {
  feed: {
    defaultPageSize: 20,
    maxPageSize: 100,
    /** Unread badge count cap for display, e.g. "99+" */
    unreadBadgeCap: 99,
  },
  sse: {
    keepAliveIntervalMs: 15_000,
    reconnectIntervalMs: 3_000,
    /** Close cleanly before Vercel's 300s hard timeout; browser reconnects via retry: directive */
    maxStreamDurationMs: 240_000,
  },
  retention: {
    /** Keep read notifications for 90 days */
    readNotificationRetentionDays: 90,
    /** Auto-archive unread notifications older than 180 days */
    unreadNotificationArchiveDays: 180,
  },
  priorityRank: {
    urgent: 1,
    high: 2,
    normal: 5,
    low: 10,
  } as const,
} as const;
