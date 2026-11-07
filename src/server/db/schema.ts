import { z } from 'zod';
import { CLINIC_TIMEZONE, toSafeDate } from '@/lib/timezone';

/**
 * MariaDB DateTime Formatter
 * Strict rule: MariaDB rejects 'T', milliseconds, or 'Z'.
 * Returns 'YYYY-MM-DD HH:mm:ss' anchored to clinic timezone (Africa/Cairo).
 */
export function formatMariaDbDateTime(input?: Date | string | number | null): string {
  const d = toSafeDate(input);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const formatted = formatter.format(d);
  // en-CA format returns 'YYYY-MM-DD, HH:mm:ss' or 'YYYY-MM-DD HH:mm:ss'
  return formatted.replace(', ', ' ').trim();
}

// ============================================================================
// Table 0: portal_tenants (SaaS Centralized Tenant Registry & Topology Decoupling)
// ============================================================================
export const PortalTenantEntitySchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(128),
  slug: z.string().min(1).max(64),
  is_active: z.boolean().default(true),
  backend_strategy: z.enum(['single_db_company', 'database_per_tenant']).default('single_db_company'),
  erpnext_company_name: z.string().max(140).nullable().optional(),
  erpnext_site_url: z.string().url().max(255).nullable().optional(),
  erpnext_api_key_encrypted: z.string().nullable().optional(),
  erpnext_api_secret_encrypted: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PortalTenantEntity = z.infer<typeof PortalTenantEntitySchema>;

export const PORTAL_TENANTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS portal_tenants (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  slug VARCHAR(64) UNIQUE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  backend_strategy ENUM('single_db_company', 'database_per_tenant') NOT NULL DEFAULT 'single_db_company',
  erpnext_company_name VARCHAR(140) NULL,
  erpnext_site_url VARCHAR(255) NULL,
  erpnext_api_key_encrypted TEXT NULL,
  erpnext_api_secret_encrypted TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_tenant_lookup (slug, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 1: communication_provider_accounts
// ============================================================================
export const ProviderAccountEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64).nullable().optional(),
  branch_id: z.string().max(64).nullable().optional(),
  user_id: z.string().max(64).nullable().optional(),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push']),
  provider_type: z.string().max(32),
  account_name: z.string().min(1).max(128),
  sender_identity: z.string().min(1).max(128),
  credentials_encrypted: z.string().min(1),
  is_default: z.boolean().default(false),
  is_enabled: z.boolean().default(true),
  priority: z.number().int().default(10),
  rate_limit_per_minute: z.number().int().positive().nullable().optional(),
  health_status: z.enum(['healthy', 'degraded', 'failing', 'unconfigured']).default('unconfigured'),
  last_health_check_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type ProviderAccountEntity = z.infer<typeof ProviderAccountEntitySchema>;

export const COMMUNICATION_PROVIDER_ACCOUNTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_provider_accounts (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NULL,
  branch_id VARCHAR(64) NULL,
  user_id VARCHAR(64) NULL,
  channel ENUM('email', 'sms', 'whatsapp', 'push') NOT NULL,
  provider_type VARCHAR(32) NOT NULL,
  account_name VARCHAR(128) NOT NULL,
  sender_identity VARCHAR(128) NOT NULL,
  credentials_encrypted TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  priority INT NOT NULL DEFAULT 10,
  rate_limit_per_minute INT NULL,
  health_status ENUM('healthy', 'degraded', 'failing', 'unconfigured') NOT NULL DEFAULT 'unconfigured',
  last_health_check_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_provider_resolution (channel, tenant_id, user_id, is_enabled, priority),
  INDEX idx_provider_branch (tenant_id, branch_id, channel, is_enabled),
  INDEX idx_provider_tenant (tenant_id, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 2: communication_messages
// ============================================================================
export const CommunicationMessageEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  branch_id: z.string().max(64).nullable().optional(),
  correlation_id: z.string().max(64).nullable().optional(),
  source_module: z.string().max(32),
  recipient_id: z.string().max(64),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push', 'in_app']),
  provider_account_id: z.string().max(36).nullable().optional(),
  provider_type: z.string().max(32),
  destination: z.string().max(255),
  body: z.string().nullable().optional(),
  status: z.enum(['queued', 'dispatched', 'delivered', 'failed', 'bounced', 'read']),
  provider_message_id: z.string().max(128).nullable().optional(),
  error_code: z.string().max(64).nullable().optional(),
  error_message: z.string().nullable().optional(),
  dispatched_at: z.string().nullable().optional(),
  delivered_at: z.string().nullable().optional(),
  created_at: z.string(),
});
export type CommunicationMessageEntity = z.infer<typeof CommunicationMessageEntitySchema>;

export const COMMUNICATION_MESSAGES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_messages (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  branch_id VARCHAR(64) NULL,
  correlation_id VARCHAR(64) NULL,
  source_module VARCHAR(32) NOT NULL,
  recipient_id VARCHAR(64) NOT NULL,
  channel ENUM('email', 'sms', 'whatsapp', 'push', 'in_app') NOT NULL,
  provider_account_id VARCHAR(36) NULL,
  provider_type VARCHAR(32) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  body TEXT NULL,
  status ENUM('queued', 'dispatched', 'delivered', 'failed', 'bounced', 'read') NOT NULL DEFAULT 'queued',
  provider_message_id VARCHAR(128) NULL,
  error_code VARCHAR(64) NULL,
  error_message TEXT NULL,
  dispatched_at DATETIME NULL,
  delivered_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comm_correlation (correlation_id, source_module),
  INDEX idx_comm_recipient (recipient_id, created_at),
  INDEX idx_comm_status (status, channel),
  INDEX idx_tenant_created (tenant_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 3: communication_campaigns
// ============================================================================
export const CommunicationCampaignEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  name: z.string().min(1).max(255),
  channel: z.enum(['whatsapp', 'sms', 'email']),
  template_id: z.string().max(36),
  status: z.enum(['draft', 'scheduled', 'processing', 'completed', 'canceled']),
  total_recipients: z.number().int().nonnegative().default(0),
  sent_count: z.number().int().nonnegative().default(0),
  failed_count: z.number().int().nonnegative().default(0),
  scheduled_at: z.string().nullable().optional(),
  completed_at: z.string().nullable().optional(),
  created_at: z.string(),
});
export type CommunicationCampaignEntity = z.infer<typeof CommunicationCampaignEntitySchema>;

export const COMMUNICATION_CAMPAIGNS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_campaigns (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  channel ENUM('whatsapp', 'sms', 'email') NOT NULL,
  template_id VARCHAR(36) NOT NULL,
  status ENUM('draft', 'scheduled', 'processing', 'completed', 'canceled') NOT NULL DEFAULT 'draft',
  total_recipients INT NOT NULL DEFAULT 0,
  sent_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  scheduled_at DATETIME NULL,
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_campaign_tenant (tenant_id, status, scheduled_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 4: communication_campaign_recipients
// ============================================================================
export const CampaignRecipientEntitySchema = z.object({
  id: z.string().uuid(),
  campaign_id: z.string().uuid(),
  recipient_id: z.string().max(64),
  destination: z.string().max(255),
  status: z.enum(['pending', 'sent', 'failed']),
  message_id: z.string().uuid().nullable().optional(),
});
export type CampaignRecipientEntity = z.infer<typeof CampaignRecipientEntitySchema>;

export const COMMUNICATION_CAMPAIGN_RECIPIENTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_campaign_recipients (
  id VARCHAR(36) PRIMARY KEY,
  campaign_id VARCHAR(36) NOT NULL,
  recipient_id VARCHAR(64) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  status ENUM('pending', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  message_id VARCHAR(36) NULL,
  INDEX idx_recipients_campaign (campaign_id, status),
  FOREIGN KEY (campaign_id) REFERENCES communication_campaigns(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 5: in_app_notifications
// ============================================================================
export const InAppNotificationEntitySchema = z.object({
  id: z.string().min(1).max(64),
  tenant_id: z.string().max(64),
  recipient_user_id: z.string().max(64),
  broadcast_id: z.string().max(36).nullable().optional(),
  category: z.enum(['appointment', 'clinical', 'billing', 'system', 'general']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']),
  title: z.string().min(1).max(255),
  message: z.string().min(1),
  action_url: z.string().max(512).nullable().optional(),
  metadata_json: z.record(z.string(), z.unknown()).nullable().optional(),
  read_at: z.string().nullable().optional(),
  dismissed_at: z.string().nullable().optional(),
  created_at: z.string(),
});
export type InAppNotificationEntity = z.infer<typeof InAppNotificationEntitySchema>;

export const IN_APP_NOTIFICATIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS in_app_notifications (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  recipient_user_id VARCHAR(64) NOT NULL,
  broadcast_id VARCHAR(36) NULL,
  category ENUM('appointment', 'clinical', 'billing', 'system', 'general') NOT NULL,
  priority ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  action_url VARCHAR(512) NULL,
  metadata_json JSON NULL,
  read_at DATETIME NULL,
  dismissed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_in_app_feed (recipient_user_id, read_at, dismissed_at, created_at),
  INDEX idx_in_app_tenant (tenant_id, created_at),
  INDEX idx_in_app_broadcast_id (broadcast_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 6: user_notification_preferences
// ============================================================================
export const UserNotificationPreferenceEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  user_id: z.string().max(64),
  category: z.enum(['appointment', 'clinical', 'billing', 'system', 'general']),
  enabled_channels: z.array(z.enum(['in_app', 'email', 'sms', 'whatsapp', 'push'])),
  quiet_hours_start: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  quiet_hours_end: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
});
export type UserNotificationPreferenceEntity = z.infer<typeof UserNotificationPreferenceEntitySchema>;

export const USER_NOTIFICATION_PREFERENCES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS user_notification_preferences (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  category ENUM('appointment', 'clinical', 'billing', 'system', 'general') NOT NULL,
  enabled_channels JSON NOT NULL,
  quiet_hours_start VARCHAR(5) NULL,
  quiet_hours_end VARCHAR(5) NULL,
  UNIQUE KEY uq_user_pref (tenant_id, user_id, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 7: notification_broadcasts
// ============================================================================
export const NotificationBroadcastEntitySchema = z.object({
  id: z.string().min(1).max(64),
  tenant_id: z.string().max(64),
  sender_user_id: z.string().max(128),
  title: z.string().min(1).max(255),
  message: z.string().min(1),
  category: z.enum(['appointment', 'clinical', 'billing', 'system', 'general']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']),
  action_url: z.string().max(512).nullable().optional(),
  criteria_json: z.record(z.string(), z.unknown()).nullable().optional(),
  total_recipients: z.number().int().default(0),
  created_at: z.string(),
});
export type NotificationBroadcastEntity = z.infer<typeof NotificationBroadcastEntitySchema>;

export const NOTIFICATION_BROADCASTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS notification_broadcasts (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  sender_user_id VARCHAR(128) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  category ENUM('appointment', 'clinical', 'billing', 'system', 'general') NOT NULL DEFAULT 'general',
  priority ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
  action_url VARCHAR(512) NULL,
  criteria_json JSON NULL,
  total_recipients INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_broadcasts_tenant (tenant_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;
