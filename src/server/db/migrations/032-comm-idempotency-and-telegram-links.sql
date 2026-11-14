-- Migration 032-comm-idempotency-and-telegram-links.sql
-- Adds compound index for EC-003 inbound webhook provider_message_id idempotency
-- and creates communication_telegram_links for EC-004 /start deep-link persistence.

SET @dbname = DATABASE();
SET @tablename = 'communication_messages';

SET @precheck = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND INDEX_NAME = 'idx_comm_provider_msg_id'
);
SET @sql = IF(
  @precheck = 0,
  'ALTER TABLE communication_messages ADD INDEX idx_comm_provider_msg_id (provider_type, provider_message_id)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS communication_telegram_links (
  id VARCHAR(36) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  patient_id VARCHAR(64) NOT NULL,
  chat_id VARCHAR(64) NOT NULL,
  telegram_username VARCHAR(128) NULL,
  provider_account_id VARCHAR(36) NULL,
  linked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tg_tenant_patient (tenant_id, patient_id),
  INDEX idx_tg_chat (chat_id, tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
