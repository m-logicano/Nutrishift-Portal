-- ============================================================================
-- Migration: 026-create-usage-stats-table.sql
-- Description: Create communication_account_usage_stats for hourly metrics tracking
-- ============================================================================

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
