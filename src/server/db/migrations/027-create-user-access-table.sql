-- ============================================================================
-- Migration: 027-create-user-access-table.sql
-- Description: Create user_access_to_provider_accounts for granular BYOK & quotas
-- ============================================================================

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
