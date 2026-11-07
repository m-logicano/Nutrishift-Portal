-- Migration 024-create-portal-tenants.sql
-- Creates the centralized SaaS Tenant Registry table in MariaDB.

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
