-- ============================================================================
-- Migration: 028-create-communication-providers-table.sql
-- Description: Create communication_providers catalog metadata table (Option B)
-- ============================================================================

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
