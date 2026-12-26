-- Migration: 062-create-resource-entitlements.sql
-- Explicit, Customer-owned entitlements for registered_asset resources in the Patient Portal library.

CREATE TABLE IF NOT EXISTS app_resource_entitlements (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) NOT NULL,
  patient_id VARCHAR(64) NULL,
  resource_id VARCHAR(64) NOT NULL,
  source_module ENUM('chat', 'workflows', 'manual') NOT NULL DEFAULT 'manual',
  allow_download TINYINT(1) NOT NULL DEFAULT 1,
  granted_by VARCHAR(120) NOT NULL,
  granted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  valid_until DATE NULL,
  revoked_at DATETIME NULL,
  revoked_by VARCHAR(120) NULL,
  metadata_json JSON NULL,
  UNIQUE KEY uq_res_ent_tenant_cust_res (tenant_id, customer_id, resource_id),
  INDEX idx_res_ent_cust_active (tenant_id, customer_id, revoked_at, valid_until),
  INDEX idx_res_ent_resource (tenant_id, resource_id, revoked_at),
  CONSTRAINT fk_res_ent_resource
    FOREIGN KEY (resource_id) REFERENCES app_resources(id)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
