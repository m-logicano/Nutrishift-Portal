-- Migration: 056-create-occupations-catalog.sql
-- Tenant-scoped dynamic catalog for patient occupations (searchable + creatable).

CREATE TABLE IF NOT EXISTS occupations (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  label_ar VARCHAR(120) NOT NULL,
  label_en VARCHAR(120) NULL,
  normalized_key VARCHAR(160) NOT NULL,
  normalized_key_en VARCHAR(160) NULL,
  category VARCHAR(64) NULL,
  sort_order INT NOT NULL DEFAULT 1000,
  is_system_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_occupations_tenant_key (tenant_id, normalized_key),
  INDEX idx_occupations_tenant_key_en (tenant_id, normalized_key_en),
  INDEX idx_occupations_tenant_active (tenant_id, is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
