-- Migration: 058-add-workflow-trigger-mode.sql
-- Adds trigger_mode ('event' | 'manual' | 'both') and category_tag to workflow_definitions
-- so clinicians can trigger eligible workflows directly from the Patient Profile.

ALTER TABLE workflow_definitions
  ADD COLUMN trigger_mode ENUM('event', 'manual', 'both') NOT NULL DEFAULT 'event' AFTER trigger_event,
  ADD COLUMN category_tag VARCHAR(64) NULL AFTER trigger_mode;

CREATE INDEX idx_wfd_tenant_trigger_mode
  ON workflow_definitions (tenant_id, trigger_mode, is_active);
