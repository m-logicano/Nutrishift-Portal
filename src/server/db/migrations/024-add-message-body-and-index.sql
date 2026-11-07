-- Migration 024-add-message-body-and-index.sql
-- Normalizes communication_messages with a dedicated body column, optional branch_id, and compound index.

-- 1. Add body and branch_id columns to communication_messages if not exists
SET @dbname = DATABASE();
SET @tablename = 'communication_messages';

-- Column: body
SET @precheck = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = 'body');
SET @sql = IF(@precheck = 0, 'ALTER TABLE communication_messages ADD COLUMN body TEXT NULL AFTER destination', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Column: branch_id on communication_messages
SET @precheck = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = 'branch_id');
SET @sql = IF(@precheck = 0, 'ALTER TABLE communication_messages ADD COLUMN branch_id VARCHAR(64) NULL AFTER tenant_id', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Column: branch_id on communication_provider_accounts
SET @precheck = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_provider_accounts' AND COLUMN_NAME = 'branch_id');
SET @sql = IF(@precheck = 0, 'ALTER TABLE communication_provider_accounts ADD COLUMN branch_id VARCHAR(64) NULL AFTER tenant_id', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Index: idx_tenant_created on communication_messages
SET @precheck = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND INDEX_NAME = 'idx_tenant_created');
SET @sql = IF(@precheck = 0, 'ALTER TABLE communication_messages ADD INDEX idx_tenant_created (tenant_id, created_at)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Idempotent Backfill: Promote chat message text from error_message to body
UPDATE communication_messages
SET
  body = error_message,
  error_message = NULL
WHERE
  source_module = 'chat'
  AND error_code IS NULL
  AND error_message IS NOT NULL
  AND (body IS NULL OR body = '');
