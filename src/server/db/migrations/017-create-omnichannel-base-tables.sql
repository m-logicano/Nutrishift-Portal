-- Migration 017: Initial Omnichannel Communications, Provider Accounts & In-App Notifications Schema
-- Creates base tables defined in Feature 017.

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

CREATE TABLE IF NOT EXISTS communication_messages (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  branch_id VARCHAR(64) NULL,
  correlation_id VARCHAR(64) NULL,
  source_module VARCHAR(32) NOT NULL,
  recipient_id VARCHAR(64) NOT NULL,
  channel ENUM('email', 'sms', 'whatsapp', 'push', 'in_app', 'telegram') NOT NULL,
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
  INDEX idx_tenant_created (tenant_id, created_at),
  INDEX idx_comm_provider_msg_id (provider_type, provider_message_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
