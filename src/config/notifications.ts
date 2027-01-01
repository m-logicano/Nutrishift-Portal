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
  polling: {
    /** Global admin header bell (paused automatically when tab is hidden) */
    bellIntervalMs: 45_000,
    /** Patient communications panel background updates (updatesOnly mode) */
    patientCommsIntervalMs: 30_000,
    /** Active doctor-patient chat screen */
    chatIntervalMs: 20_000,
    /** Upper bound for exponential backoff after transient errors */
    maxBackoffMs: 120_000,
    /** ±10% jitter to avoid synchronized polling bursts */
    jitterRatio: 0.1,
  },
  api: {
    feed: (limit?: number): string => {
      const params = new URLSearchParams();
      if (typeof limit === 'number') {
        params.set('limit', String(limit));
      }
      const query = params.toString();
      return query ? `/api/notifications?${query}` : '/api/notifications';
    },
    mutate: '/api/notifications',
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
