import { z } from 'zod';
import { CLINIC_TIMEZONE, isValidMariaDbDateTime, toSafeDate } from '@/lib/timezone';

/**
 * MariaDB DateTime Formatter
 * Strict rule: MariaDB rejects 'T', milliseconds, or 'Z'.
 * Returns 'YYYY-MM-DD HH:mm:ss' anchored to clinic timezone (Africa/Cairo).
 * Idempotent: already-formatted naive MariaDB strings are returned unchanged so
 * UTC hosts (e.g. Vercel) never double-shift timestamps by +2h/+3h.
 */
export function formatMariaDbDateTime(input?: Date | string | number | null): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (isValidMariaDbDateTime(trimmed)) {
      return trimmed;
    }
  }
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

  // en-CA format returns 'YYYY-MM-DD, HH:mm:ss' or 'YYYY-MM-DD HH:mm:ss'
  return formatter.format(d).replace(', ', ' ').replace(/ 24:/, ' 00:').trim();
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
  channel: z.enum(['email', 'sms', 'whatsapp', 'push', 'telegram']),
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
  channel ENUM('email', 'sms', 'whatsapp', 'push', 'telegram') NOT NULL,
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
  direction: z.enum(['outbound', 'inbound']).default('outbound'),
  recipient_id: z.string().max(64),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push', 'in_app', 'telegram']),
  provider_account_id: z.string().max(36).nullable().optional(),
  provider_type: z.string().max(32),
  destination: z.string().max(255),
  subject: z.string().max(255).nullable().optional(),
  body: z.string().nullable().optional(),
  metadata_json: z.record(z.string(), z.unknown()).nullable().optional(),
  template_id: z.string().max(64).nullable().optional(),
  template_key: z.string().max(96).nullable().optional(),
  template_version: z.number().int().positive().nullable().optional(),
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
  direction ENUM('outbound', 'inbound') NOT NULL DEFAULT 'outbound',
  recipient_id VARCHAR(64) NOT NULL,
  channel ENUM('email', 'sms', 'whatsapp', 'push', 'in_app', 'telegram') NOT NULL,
  provider_account_id VARCHAR(36) NULL,
  provider_type VARCHAR(32) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NULL,
  body TEXT NULL,
  metadata_json JSON NULL,
  template_id VARCHAR(64) NULL,
  template_key VARCHAR(96) NULL,
  template_version INT NULL,
  status ENUM('queued', 'dispatched', 'delivered', 'failed', 'bounced', 'read') NOT NULL DEFAULT 'queued',
  provider_message_id VARCHAR(128) NULL,
  error_code VARCHAR(64) NULL,
  error_message TEXT NULL,
  dispatched_at DATETIME NULL,
  delivered_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comm_correlation (correlation_id, source_module),
  INDEX idx_comm_recipient (recipient_id, created_at),
  INDEX idx_comm_tenant_recipient_created (tenant_id, recipient_id, created_at),
  INDEX idx_comm_status (status, channel),
  INDEX idx_tenant_created (tenant_id, created_at),
  INDEX idx_comm_provider_msg_id (provider_type, provider_message_id),
  INDEX idx_comm_msg_template (tenant_id, template_id)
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

// ============================================================================
// Table 8: communication_account_usage_stats
// ============================================================================
export const CommunicationAccountUsageStatsEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  provider_account_id: z.string().uuid(),
  user_id: z.string().max(64),
  user_type: z.enum(['doctor', 'staff', 'admin', 'patient', 'system']).default('system'),
  usage_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  usage_hour: z.number().int().min(0).max(23),
  channel_type: z.enum(['email', 'sms', 'whatsapp', 'push', 'telegram']),
  message_count: z.number().int().nonnegative().default(1),
  successful_count: z.number().int().nonnegative().default(0),
  failed_count: z.number().int().nonnegative().default(0),
  total_cost: z.number().nonnegative().default(0),
  cost_currency: z.string().max(8).default('EGP'),
  created_at: z.string(),
  updated_at: z.string(),
});
export type CommunicationAccountUsageStatsEntity = z.infer<typeof CommunicationAccountUsageStatsEntitySchema>;

export const COMMUNICATION_ACCOUNT_USAGE_STATS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_account_usage_stats (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  provider_account_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  user_type VARCHAR(32) NOT NULL DEFAULT 'system',
  usage_date DATE NOT NULL,
  usage_hour TINYINT UNSIGNED NOT NULL,
  channel_type ENUM('email', 'sms', 'whatsapp', 'push', 'telegram') NOT NULL,
  message_count INT UNSIGNED NOT NULL DEFAULT 1,
  successful_count INT UNSIGNED NOT NULL DEFAULT 0,
  failed_count INT UNSIGNED NOT NULL DEFAULT 0,
  total_cost DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
  cost_currency VARCHAR(8) NOT NULL DEFAULT 'EGP',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_account_user_hourly (tenant_id, provider_account_id, user_id, usage_date, usage_hour, channel_type),
  INDEX idx_usage_account_date (provider_account_id, usage_date),
  INDEX idx_usage_user_date (user_id, usage_date),
  INDEX idx_usage_tenant_date (tenant_id, usage_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 9: user_access_to_provider_accounts
// ============================================================================
export const UserAccessToProviderAccountEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  provider_account_id: z.string().uuid(),
  user_id: z.string().max(64),
  access_level: z.enum(['send', 'manage']).default('send'),
  daily_limit: z.number().int().positive().nullable().optional(),
  monthly_limit: z.number().int().positive().nullable().optional(),
  is_active: z.boolean().default(true),
  expires_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type UserAccessToProviderAccountEntity = z.infer<typeof UserAccessToProviderAccountEntitySchema>;

export const USER_ACCESS_TO_PROVIDER_ACCOUNTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS user_access_to_provider_accounts (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  provider_account_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  access_level ENUM('send', 'manage') NOT NULL DEFAULT 'send',
  daily_limit INT UNSIGNED NULL,
  monthly_limit INT UNSIGNED NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_user_provider_account (tenant_id, provider_account_id, user_id),
  INDEX idx_user_access_lookup (user_id, is_active, access_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 10: communication_providers
// ============================================================================
export const CommunicationProviderMetadataEntitySchema = z.object({
  id: z.string().uuid(),
  name: z.string().max(32),
  display_name: z.string().max(128),
  base_url: z.string().max(255),
  supported_channels: z.array(z.enum(['email', 'sms', 'whatsapp', 'push', 'telegram'])),
  documentation_url: z.string().max(255).nullable().optional(),
  is_active: z.boolean().default(true),
  priority: z.number().int().default(10),
  created_at: z.string(),
  updated_at: z.string(),
});
export type CommunicationProviderMetadataEntity = z.infer<typeof CommunicationProviderMetadataEntitySchema>;

export const COMMUNICATION_PROVIDERS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_providers (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(32) NOT NULL UNIQUE,
  display_name VARCHAR(128) NOT NULL,
  base_url VARCHAR(255) NOT NULL,
  supported_channels JSON NOT NULL,
  documentation_url VARCHAR(255) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  priority INT NOT NULL DEFAULT 10,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_providers_active_priority (is_active, priority)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 11: communication_telegram_links
// ============================================================================
export const CommunicationTelegramLinkEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  patient_id: z.string().max(64),
  chat_id: z.string().max(64),
  telegram_username: z.string().max(128).nullable().optional(),
  provider_account_id: z.string().max(36).nullable().optional(),
  linked_at: z.string(),
});
export type CommunicationTelegramLinkEntity = z.infer<typeof CommunicationTelegramLinkEntitySchema>;

export const COMMUNICATION_TELEGRAM_LINKS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS communication_telegram_links (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  chat_id VARCHAR(64) NOT NULL,
  telegram_username VARCHAR(128) NULL,
  provider_account_id VARCHAR(36) NULL,
  linked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tg_tenant_patient (tenant_id, patient_id),
  INDEX idx_tg_chat (chat_id, tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 12: service_reports
// ============================================================================
export const ServiceReportEntitySchema = z.object({
  id: z.string().uuid(),
  patient_id: z.string().max(64),
  service_code: z.string().max(64),
  template_id: z.string().max(64),
  billing_source: z.enum(['standalone_invoice', 'package_entitlement', 'direct_clinical']),
  invoice_id: z.string().max(64).nullable().optional(),
  entitlement_id: z.string().max(64).nullable().optional(),
  appointment_id: z.string().max(64).nullable().optional(),
  document_id: z.string().max(64).nullable().optional(),
  capture_method: z
    .enum(['app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import'])
    .nullable()
    .optional(),
  status: z.enum([
    'registered',
    'awaiting_document',
    'preliminary',
    'extraction_failed',
    'final',
    'amended',
    'cancelled',
  ]),
  version: z.number().int().positive(),
  extracted_json: z.record(z.string(), z.unknown()).nullable().optional(),
  verified_json: z.record(z.string(), z.unknown()).nullable().optional(),
  verification_audit_json: z.record(z.string(), z.unknown()).nullable().optional(),
  sync_status_json: z.record(z.string(), z.unknown()),
  extraction_error_json: z.record(z.string(), z.unknown()).nullable().optional(),
  created_by: z.string().max(128),
  created_at: z.string(),
  updated_at: z.string(),
});
export type ServiceReportEntity = z.infer<typeof ServiceReportEntitySchema>;

export const SERVICE_REPORTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS service_reports (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL,
  service_code VARCHAR(64) NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  billing_source ENUM('standalone_invoice', 'package_entitlement', 'direct_clinical') NOT NULL,
  invoice_id VARCHAR(64) NULL,
  entitlement_id VARCHAR(64) NULL,
  appointment_id VARCHAR(64) NULL,
  document_id VARCHAR(64) NULL,
  capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import') NULL,
  status ENUM(
    'registered',
    'awaiting_document',
    'preliminary',
    'extraction_failed',
    'final',
    'amended',
    'cancelled'
  ) NOT NULL DEFAULT 'registered',
  version INT NOT NULL DEFAULT 1,
  extracted_json JSON NULL,
  verified_json JSON NULL,
  verification_audit_json JSON NULL,
  sync_status_json JSON NOT NULL,
  extraction_error_json JSON NULL,
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_srv_rep_patient (patient_id, status, created_at),
  INDEX idx_srv_rep_queue (status, updated_at),
  INDEX idx_srv_rep_service (service_code, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 13: patient_inbody_assessments
// ============================================================================
export const PatientInBodyAssessmentEntitySchema = z.object({
  id: z.string().uuid(),
  patient_id: z.string().max(64),
  service_report_id: z.string().uuid(),
  document_id: z.string().max(64).nullable().optional(),
  assessed_at: z.string(),
  weight_kg: z.number(),
  height_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  smm_kg: z.number().nullable().optional(),
  bfm_kg: z.number().nullable().optional(),
  ffm_kg: z.number().nullable().optional(),
  pbf: z.number().nullable().optional(),
  visceral_fat_level: z.number().int().nullable().optional(),
  bmr_kcal: z.number().int().nullable().optional(),
  whr: z.number().nullable().optional(),
  inbody_score: z.number().int().nullable().optional(),
  tbw_liters: z.number().nullable().optional(),
  capture_method: z.enum(['app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import']),
  device_model: z.string().max(32).default('H30'),
  external_scan_id: z.string().max(128).nullable().optional(),
  extended_metrics_json: z.record(z.string(), z.unknown()).nullable().optional(),
  is_pinned: z.number().int().min(0).max(1).default(0),
  pinned_at: z.string().nullable().optional(),
  pinned_by: z.string().max(128).nullable().optional(),
  verified_by: z.string().max(128),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PatientInBodyAssessmentEntity = z.infer<typeof PatientInBodyAssessmentEntitySchema>;

export const PATIENT_INBODY_ASSESSMENTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS patient_inbody_assessments (
  id VARCHAR(36) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL,
  service_report_id VARCHAR(36) NOT NULL UNIQUE,
  document_id VARCHAR(64) NULL,
  assessed_at DATETIME NOT NULL,
  weight_kg DECIMAL(6,2) NOT NULL,
  height_cm DECIMAL(5,2) NULL,
  bmi DECIMAL(5,2) NULL,
  smm_kg DECIMAL(6,2) NULL,
  bfm_kg DECIMAL(6,2) NULL,
  ffm_kg DECIMAL(6,2) NULL,
  pbf DECIMAL(5,2) NULL,
  visceral_fat_level INT NULL,
  bmr_kcal INT NULL,
  whr DECIMAL(4,2) NULL,
  inbody_score INT NULL,
  tbw_liters DECIMAL(5,2) NULL,
  capture_method ENUM('app_ai_ocr', 'hardware_lcd_derived', 'manual_full', 'device_file_import') NOT NULL,
  device_model VARCHAR(32) NOT NULL DEFAULT 'H30',
  external_scan_id VARCHAR(128) NULL UNIQUE,
  extended_metrics_json JSON NULL,
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  pinned_at DATETIME NULL,
  pinned_by VARCHAR(128) NULL,
  verified_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inbody_patient_date (patient_id, assessed_at DESC),
  INDEX idx_inbody_patient_pinned (patient_id, is_pinned)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 14: portal_outbox_events (Transactional Outbox — MariaDB -> BullMQ)
// ============================================================================
export const PortalOutboxEventEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  event_type: z.string().max(64),
  aggregate_type: z.string().max(64).nullable().optional(),
  aggregate_id: z.string().max(64).nullable().optional(),
  payload_json: z.record(z.string(), z.unknown()),
  status: z.enum(['pending', 'dispatched_to_queue', 'dead_letter']).default('pending'),
  retry_count: z.number().int().default(0),
  created_at: z.string(),
  processed_at: z.string().nullable().optional(),
});
export type PortalOutboxEventEntity = z.infer<typeof PortalOutboxEventEntitySchema>;

export const PORTAL_OUTBOX_EVENTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS portal_outbox_events (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  aggregate_type VARCHAR(64) NULL,
  aggregate_id VARCHAR(64) NULL,
  payload_json JSON NOT NULL,
  status ENUM('pending', 'dispatched_to_queue', 'dead_letter') NOT NULL DEFAULT 'pending',
  retry_count INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME NULL,
  INDEX idx_outbox_pending (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Table 15: erpnext_webhook_dedup (Idempotent Webhook Processing)
// ============================================================================
export const ErpNextWebhookDedupEntitySchema = z.object({
  id: z.string().uuid(),
  doctype: z.string().max(128),
  docname: z.string().max(140),
  modified: z.string().max(32),
  created_at: z.string(),
});
export type ErpNextWebhookDedupEntity = z.infer<typeof ErpNextWebhookDedupEntitySchema>;

export const ERPNEXT_WEBHOOK_DEDUP_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS erpnext_webhook_dedup (
  id VARCHAR(36) PRIMARY KEY,
  doctype VARCHAR(128) NOT NULL,
  docname VARCHAR(140) NOT NULL,
  modified VARCHAR(32) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webhook_dedup (doctype, docname, modified),
  INDEX idx_dedup_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Tables 16-28: Clinical Labs & Investigations Platform (Feature 093 / Mig 047)
// ============================================================================
export const InvestigationOrderEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  order_number: z.string().max(32),
  patient_id: z.string().max(64),
  practitioner_id: z.string().max(64),
  appointment_id: z.string().max(64).nullable().optional(),
  panel_id: z.string().max(36).nullable().optional(),
  urgency: z.enum(['routine', 'urgent', 'stat']),
  clinical_notes: z.string().nullable().optional(),
  prep_summary_en: z.string().nullable().optional(),
  prep_summary_ar: z.string().nullable().optional(),
  status: z.enum([
    'ordered',
    'awaiting_document',
    'document_uploaded',
    'in_review',
    'completed',
    'cancelled',
  ]),
  version: z.number().int().positive(),
  created_by: z.string().max(128),
  created_at: z.string(),
  updated_at: z.string(),
});
export type InvestigationOrderEntity = z.infer<typeof InvestigationOrderEntitySchema>;

export const InvestigationResultEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  order_id: z.string().uuid().nullable().optional(),
  patient_id: z.string().max(64),
  domain: z.enum(['laboratory', 'imaging', 'other']),
  entry_origin: z.enum(['clinic_order', 'ad_hoc_external']),
  status: z.enum([
    'awaiting_document',
    'preliminary',
    'extraction_failed',
    'final',
    'amended',
    'cancelled',
  ]),
  version: z.number().int().positive(),
  ai_profile_key: z.string().max(64).nullable().optional(),
  performing_center: z.string().max(160).nullable().optional(),
  report_date: z.string().nullable().optional(),
  abnormal_count: z.number().int().nonnegative(),
  critical_count: z.number().int().nonnegative(),
  ambiguous_count: z.number().int().nonnegative(),
  unit_mismatch_count: z.number().int().nonnegative(),
  created_by: z.string().max(128),
  verified_by: z.string().max(128).nullable().optional(),
  verified_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type InvestigationResultEntity = z.infer<typeof InvestigationResultEntitySchema>;

export const AIProviderEntitySchema = z.object({
  id: z.string().min(1).max(64),
  provider_key: z.string().min(2).max(64),
  display_name: z.string().min(1).max(120),
  display_name_ar: z.string().min(1).max(120),
  protocol_family: z.enum([
    'google_gemini',
    'openai_compatible',
    'anthropic_messages',
    'custom_http',
  ]),
  description: z.string().max(500).nullable().optional(),
  is_built_in: z.boolean().default(false),
  is_active: z.boolean().default(true),
  credential_schema_json: z.array(z.record(z.string(), z.unknown())),
  model_config_schema_json: z.array(z.record(z.string(), z.unknown())),
  mapping_config_json: z.record(z.string(), z.unknown()),
  available_models_json: z.array(z.record(z.string(), z.unknown())),
  capabilities_json: z.array(z.string()),
  created_at: z.string(),
  updated_at: z.string(),
});
export type AIProviderEntity = z.infer<typeof AIProviderEntitySchema>;

export const AIProviderAccountEntitySchema = z.object({
  id: z.string().min(1).max(64),
  provider_id: z.string().min(1).max(64),
  account_name: z.string().min(1).max(140),
  ownership_scope: z.enum(['tenant', 'shared_assigned', 'platform_global', 'user_byok']),
  owner_tenant_id: z.string().max(64).nullable().optional(),
  branch_id: z.string().max(64).nullable().optional(),
  owner_user_id: z.string().max(64).nullable().optional(),
  credentials_encrypted: z.string().min(1),
  credential_hints_json: z.record(z.string(), z.string()),
  model_config_overrides_json: z.record(z.string(), z.unknown()).nullable().optional(),
  default_model: z.string().max(140).nullable().optional(),
  allowed_models_json: z.array(z.string()).nullable().optional(),
  priority: z.number().int().default(100),
  daily_request_limit: z.number().int().positive().nullable().optional(),
  daily_token_limit: z.number().int().positive().nullable().optional(),
  monthly_token_limit: z.number().int().positive().nullable().optional(),
  is_enabled: z.boolean().default(true),
  health_status: z.enum(['healthy', 'degraded', 'failing', 'unconfigured']).default('unconfigured'),
  last_health_check_at: z.string().nullable().optional(),
  last_health_error: z.string().max(500).nullable().optional(),
  cooldown_until: z.string().nullable().optional(),
  created_by: z.string().max(64).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type AIProviderAccountEntity = z.infer<typeof AIProviderAccountEntitySchema>;

export const AIProviderAccountAssignmentEntitySchema = z.object({
  id: z.string().min(1).max(64),
  account_id: z.string().min(1).max(64),
  tenant_id: z.string().min(1).max(64),
  priority: z.number().int().default(100),
  allowed_models_json: z.array(z.string()).nullable().optional(),
  daily_request_limit: z.number().int().positive().nullable().optional(),
  daily_token_limit: z.number().int().positive().nullable().optional(),
  monthly_token_limit: z.number().int().positive().nullable().optional(),
  is_enabled: z.boolean().default(true),
  assigned_by: z.string().max(64).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type AIProviderAccountAssignmentEntity = z.infer<
  typeof AIProviderAccountAssignmentEntitySchema
>;

export const AIUserAccountAccessEntitySchema = z.object({
  id: z.string().min(1).max(64),
  account_id: z.string().min(1).max(64),
  tenant_id: z.string().min(1).max(64),
  user_id: z.string().min(1).max(64),
  is_enabled: z.boolean().default(true),
  daily_token_limit: z.number().int().positive().nullable().optional(),
  monthly_token_limit: z.number().int().positive().nullable().optional(),
  granted_by: z.string().max(64).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type AIUserAccountAccessEntity = z.infer<typeof AIUserAccountAccessEntitySchema>;

export const AIRoutingProfileEntitySchema = z.object({
  id: z.string().min(1).max(64),
  scope_tenant_key: z.string().min(1).max(64),
  tenant_id: z.string().max(64).nullable().optional(),
  profile_key: z.string().min(1).max(80),
  display_name: z.string().min(1).max(140),
  display_name_ar: z.string().max(140).nullable().optional(),
  capability: z.enum([
    'chat_stream',
    'structured_extraction',
    'multimodal_extraction',
    'text_completion',
  ]),
  system_prompt: z.string().nullable().optional(),
  temperature: z.number().min(0).max(2).default(0.1),
  max_output_tokens: z.number().int().positive().nullable().optional(),
  timeout_ms: z.number().int().min(1_000).max(180_000).default(35_000),
  max_retries: z.number().int().min(0).max(5).default(2),
  is_active: z.boolean().default(true),
  created_at: z.string(),
  updated_at: z.string(),
});
export type AIRoutingProfileEntity = z.infer<typeof AIRoutingProfileEntitySchema>;

export const AIRoutingProfileRouteEntitySchema = z.object({
  id: z.string().min(1).max(64),
  profile_id: z.string().min(1).max(64),
  route_order: z.number().int().positive(),
  provider_id: z.string().min(1).max(64),
  account_id: z.string().max(64).nullable().optional(),
  model_name: z.string().min(1).max(140),
  model_config_json: z.record(z.string(), z.unknown()).nullable().optional(),
  is_enabled: z.boolean().default(true),
  created_at: z.string(),
  updated_at: z.string(),
});
export type AIRoutingProfileRouteEntity = z.infer<typeof AIRoutingProfileRouteEntitySchema>;

export const AIUsageStatsEntitySchema = z.object({
  id: z.string().min(1).max(64),
  bucket_hour: z.string(),
  tenant_id: z.string().min(1).max(64),
  account_id: z.string().min(1).max(64),
  provider_id: z.string().min(1).max(64),
  model_name: z.string().min(1).max(140),
  scope_profile_key: z.string().max(80).default('__none__'),
  profile_key: z.string().max(80).nullable().optional(),
  scope_user_key: z.string().max(64).default('__all__'),
  user_id: z.string().max(64).nullable().optional(),
  request_count: z.number().int().nonnegative().default(0),
  error_count: z.number().int().nonnegative().default(0),
  prompt_tokens: z.number().int().nonnegative().default(0),
  completion_tokens: z.number().int().nonnegative().default(0),
  total_tokens: z.number().int().nonnegative().default(0),
  total_latency_ms: z.number().int().nonnegative().default(0),
  estimated_cost_usd: z.number().nonnegative().default(0),
  updated_at: z.string(),
});
export type AIUsageStatsEntity = z.infer<typeof AIUsageStatsEntitySchema>;

// ============================================================================
// Tables 29-30: External Account Targets & Patient External Links (Feature 098)
// ============================================================================
export const TenantExternalTargetEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  target_system: z.string().max(64),
  base_url: z.string().url().max(255),
  target_tenant_id: z.string().max(128),
  secret_env_key: z.string().max(64),
  timeout_ms: z.number().int().min(1000).max(30_000).default(8000),
  is_enabled: z.boolean().default(true),
  config_json: z.record(z.string(), z.unknown()).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type TenantExternalTargetEntity = z.infer<typeof TenantExternalTargetEntitySchema>;

export const TENANT_EXTERNAL_TARGETS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS tenant_external_targets (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  target_system VARCHAR(64) NOT NULL,
  base_url VARCHAR(255) NOT NULL,
  target_tenant_id VARCHAR(128) NOT NULL,
  secret_env_key VARCHAR(64) NOT NULL,
  timeout_ms INT UNSIGNED NOT NULL DEFAULT 8000,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tenant_target (tenant_id, target_system),
  INDEX idx_target_enabled (target_system, is_enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export const PatientExternalLinkEntitySchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().max(64),
  patient_id: z.string().max(64),
  customer_id: z.string().max(64),
  target_system: z.string().max(64),
  external_id: z.string().max(128).nullable().optional(),
  sync_status: z.enum(['pending', 'synced', 'failed']).default('pending'),
  last_event_type: z.enum(['patient.created', 'patient.updated']).default('patient.created'),
  idempotency_key: z.string().max(128),
  payload_hash: z.string().length(64).nullable().optional(),
  attempts: z.number().int().nonnegative().default(0),
  last_error: z.string().nullable().optional(),
  synced_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PatientExternalLinkEntity = z.infer<typeof PatientExternalLinkEntitySchema>;

export const PATIENT_EXTERNAL_LINKS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS patient_external_links (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  target_system VARCHAR(64) NOT NULL,
  external_id VARCHAR(128) NULL,
  sync_status ENUM('pending', 'synced', 'failed') NOT NULL DEFAULT 'pending',
  last_event_type ENUM('patient.created', 'patient.updated') NOT NULL DEFAULT 'patient.created',
  idempotency_key VARCHAR(128) NOT NULL,
  payload_hash CHAR(64) NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  synced_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tenant_patient_target (tenant_id, patient_id, target_system),
  UNIQUE KEY uq_link_idempotency_key (idempotency_key),
  INDEX idx_link_status (tenant_id, target_system, sync_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

// ============================================================================
// Retention Policy Constants & Archival Strategy
// ============================================================================
export const RETENTION_POLICY = {
  MESSAGE_BODY_REDACTION_DAYS: 90,
  OUTBOX_EVENTS_PURGE_DAYS: 30,
  OUTBOX_DISPATCHED_PURGE_DAYS: 30,
  ERPNEXT_DEDUP_PURGE_DAYS: 7,
  WEBHOOK_DEDUP_PURGE_DAYS: 7,
  WORKFLOW_STEP_LOGS_PURGE_DAYS: 180,
  USAGE_STATS_PURGE_DAYS: 365,
  BATCH_SIZE: 500,
} as const;

