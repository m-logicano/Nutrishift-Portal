-- Migration 053: Dynamic External Account Targets & Patient External Links
-- Feature: 098-mdidiet-patient-account-linking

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
