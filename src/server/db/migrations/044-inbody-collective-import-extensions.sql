-- Migration 044: InBody Multi-Device Collective Import & Baseline Pinning (Feature 090)
-- Extends patient_inbody_assessments and service_reports to support multi-device schemas,
-- external scan deduplication keys, extended metrics JSON, and longitudinal baseline pinning.

-- 1. Extend capture_method ENUM on patient_inbody_assessments
ALTER TABLE patient_inbody_assessments
  MODIFY COLUMN capture_method ENUM(
    'app_ai_ocr',
    'hardware_lcd_derived',
    'manual_full',
    'device_file_import'
  ) NOT NULL;

-- 2. Add device_model, external_scan_id, extended_metrics_json, is_pinned, pinned_at, pinned_by to patient_inbody_assessments
ALTER TABLE patient_inbody_assessments
  ADD COLUMN IF NOT EXISTS device_model VARCHAR(32) NOT NULL DEFAULT 'H30' AFTER document_id,
  ADD COLUMN IF NOT EXISTS external_scan_id VARCHAR(128) NULL AFTER device_model,
  ADD COLUMN IF NOT EXISTS extended_metrics_json LONGTEXT NULL AFTER tbw_liters,
  ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT FALSE AFTER capture_method,
  ADD COLUMN IF NOT EXISTS pinned_at DATETIME NULL AFTER is_pinned,
  ADD COLUMN IF NOT EXISTS pinned_by VARCHAR(128) NULL AFTER pinned_at;

-- 3. Add unique and composite indexes on patient_inbody_assessments
-- In MariaDB, create unique constraint on external_scan_id if it doesn't exist
SET @dbname = DATABASE();
SET @tablename = 'patient_inbody_assessments';
SET @indexname = 'uq_inbody_external_scan';

SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = @dbname
      AND TABLE_NAME = @tablename
      AND INDEX_NAME = @indexname
  ) > 0,
  'SELECT 1',
  'ALTER TABLE patient_inbody_assessments ADD UNIQUE KEY uq_inbody_external_scan (external_scan_id)'
));
PREPARE addIndexIfNotExists FROM @preparedStatement;
EXECUTE addIndexIfNotExists;
DEALLOCATE PREPARE addIndexIfNotExists;

SET @indexname2 = 'idx_inbody_pinned';
SET @preparedStatement2 = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = @dbname
      AND TABLE_NAME = @tablename
      AND INDEX_NAME = @indexname2
  ) > 0,
  'SELECT 1',
  'ALTER TABLE patient_inbody_assessments ADD INDEX idx_inbody_pinned (patient_id, is_pinned)'
));
PREPARE addIndexIfNotExists2 FROM @preparedStatement2;
EXECUTE addIndexIfNotExists2;
DEALLOCATE PREPARE addIndexIfNotExists2;

-- 4. Extend capture_method ENUM on service_reports
ALTER TABLE service_reports
  MODIFY COLUMN capture_method ENUM(
    'app_ai_ocr',
    'hardware_lcd_derived',
    'manual_full',
    'device_file_import'
  ) NULL;
