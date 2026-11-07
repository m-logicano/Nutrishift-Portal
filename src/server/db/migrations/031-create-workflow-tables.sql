-- Migration: 031-create-workflow-tables.sql
-- Workflows Center: Definitions, Execution Instances, Step Logs, and Pending Webhooks
-- Strict adherence to MariaDB DateTime format (YYYY-MM-DD HH:mm:ss, Africa/Cairo)

CREATE TABLE IF NOT EXISTS workflow_definitions (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  name VARCHAR(128) NOT NULL,
  description TEXT NULL,
  trigger_event VARCHAR(128) NOT NULL,
  ast_definition JSON NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version INT NOT NULL DEFAULT 1,
  created_by VARCHAR(64) NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_wfd_tenant_trigger (tenant_id, trigger_event, is_active),
  INDEX idx_wfd_tenant_updated (tenant_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_instances (
  id VARCHAR(64) PRIMARY KEY,
  workflow_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  status ENUM('PENDING', 'RUNNING', 'SUSPENDED', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  trigger_event VARCHAR(128) NOT NULL,
  initial_payload JSON NOT NULL,
  current_context JSON NOT NULL,
  current_node_id VARCHAR(64) NULL,
  error_message TEXT NULL,
  started_at DATETIME NOT NULL,
  completed_at DATETIME NULL,
  updated_at DATETIME NOT NULL,
  INDEX idx_wfi_tenant_status (tenant_id, status),
  INDEX idx_wfi_workflow_id (workflow_id),
  INDEX idx_wfi_started (tenant_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_step_logs (
  id VARCHAR(64) PRIMARY KEY,
  instance_id VARCHAR(64) NOT NULL,
  node_id VARCHAR(64) NOT NULL,
  node_type VARCHAR(32) NOT NULL,
  action_id VARCHAR(128) NULL,
  status ENUM('RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED') NOT NULL,
  input_data JSON NULL,
  output_data JSON NULL,
  error_details TEXT NULL,
  duration_ms INT NOT NULL DEFAULT 0,
  attempt_count INT NOT NULL DEFAULT 1,
  executed_at DATETIME NOT NULL,
  INDEX idx_wsl_instance (instance_id),
  INDEX idx_wsl_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_pending_webhooks (
  id VARCHAR(64) PRIMARY KEY,
  instance_id VARCHAR(64) NOT NULL,
  node_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  correlation_key VARCHAR(128) UNIQUE NOT NULL,
  received_payload JSON NULL,
  status ENUM('PENDING', 'RESOLVED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  resolved_at DATETIME NULL,
  INDEX idx_wpw_corr (correlation_key),
  INDEX idx_wpw_status_expires (status, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
