-- Migration 025-add-telegram-channel-enum.sql
-- Expands channel ENUM on communication_provider_accounts and communication_messages to include 'telegram'

-- 1. Modify channel enum on communication_provider_accounts
ALTER TABLE communication_provider_accounts
  MODIFY COLUMN channel ENUM('email', 'sms', 'whatsapp', 'push', 'telegram') NOT NULL;

-- 2. Modify channel enum on communication_messages
ALTER TABLE communication_messages
  MODIFY COLUMN channel ENUM('email', 'sms', 'whatsapp', 'push', 'in_app', 'telegram') NOT NULL;
