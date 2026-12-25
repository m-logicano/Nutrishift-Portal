-- Migration: 059-add-communication-message-direction-and-metadata.sql
-- Adds explicit message direction ('outbound' | 'inbound'), email/in-app subject,
-- and structured metadata_json (resourceRef, workflowInstanceId, attachmentFilename)
-- to communication_messages, eliminating the source_module === 'chat' heuristic bug.

ALTER TABLE communication_messages
  ADD COLUMN direction ENUM('outbound', 'inbound') NOT NULL DEFAULT 'outbound' AFTER source_module,
  ADD COLUMN subject VARCHAR(255) NULL AFTER destination,
  ADD COLUMN metadata_json JSON NULL AFTER body;

CREATE INDEX idx_comm_tenant_recipient_created
  ON communication_messages (tenant_id, recipient_id, created_at);
