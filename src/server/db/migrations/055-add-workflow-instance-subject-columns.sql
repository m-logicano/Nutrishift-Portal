-- Migration: 055-add-workflow-instance-subject-columns.sql
-- Adds indexed patient/appointment subject columns and deduplication key to workflow_instances
-- so per-patient lookups, batched dropdown badges, and strictly-once trigger execution are O(log n).
-- Compatible with MySQL 5.7+ and MariaDB (no IF NOT EXISTS on ALTER TABLE / CREATE INDEX).

ALTER TABLE workflow_instances
  ADD COLUMN subject_patient_id VARCHAR(64) NULL AFTER trigger_event,
  ADD COLUMN subject_appointment_id VARCHAR(64) NULL AFTER subject_patient_id,
  ADD COLUMN dedup_key VARCHAR(160) NULL AFTER subject_appointment_id;

-- Safe backfill for any existing workflow runs whose initial_payload contains patientId / appointmentId
UPDATE workflow_instances
SET
  subject_patient_id = COALESCE(
    subject_patient_id,
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(initial_payload, '$.patientId')), 'null')
  ),
  subject_appointment_id = COALESCE(
    subject_appointment_id,
    NULLIF(JSON_UNQUOTE(JSON_EXTRACT(initial_payload, '$.appointmentId')), 'null')
  )
WHERE subject_patient_id IS NULL OR subject_appointment_id IS NULL;

-- Indexes (multiple NULL dedup_key rows are permitted while non-NULL keys stay unique)
CREATE INDEX idx_wfi_tenant_patient
  ON workflow_instances (tenant_id, subject_patient_id, started_at);

CREATE INDEX idx_wfi_tenant_appointment
  ON workflow_instances (tenant_id, subject_appointment_id, started_at);

CREATE UNIQUE INDEX uq_wfi_tenant_workflow_dedup
  ON workflow_instances (tenant_id, workflow_id, dedup_key);
