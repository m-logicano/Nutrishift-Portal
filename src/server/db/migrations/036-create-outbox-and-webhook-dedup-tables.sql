-- Migration 036: Transactional Outbox Events & Webhook Deduplication Tables
-- Creates portal_outbox_events (Table 14) and erpnext_webhook_dedup (Table 15)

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

CREATE TABLE IF NOT EXISTS erpnext_webhook_dedup (
  id VARCHAR(36) PRIMARY KEY,
  doctype VARCHAR(128) NOT NULL,
  docname VARCHAR(140) NOT NULL,
  modified VARCHAR(32) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webhook_dedup (doctype, docname, modified),
  INDEX idx_dedup_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
