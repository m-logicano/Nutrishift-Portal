-- Migration: 060-add-workflow-deleted-at.sql
-- Adds soft-delete support (deleted_at) to workflow_definitions so historical
-- workflow_instances retain workflow_name on LEFT JOINs while deleted workflows
-- are excluded from active lists, triggers, and manual catalogs.

ALTER TABLE workflow_definitions
  ADD COLUMN deleted_at DATETIME NULL AFTER updated_at;

CREATE INDEX idx_wfd_tenant_deleted
  ON workflow_definitions (tenant_id, deleted_at, updated_at);
