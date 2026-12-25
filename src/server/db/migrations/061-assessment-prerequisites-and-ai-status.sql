-- Migration 061: Modality-Aware Assessment Dispatch Prerequisites & Held AI Analysis Status
-- Idempotent and strictly additive.

SET @dbname = DATABASE();

-- 1. Expand appointment_assessment_dispatches.dispatch_status ENUM to include 'awaiting_prerequisites'
ALTER TABLE appointment_assessment_dispatches
  MODIFY COLUMN dispatch_status ENUM(
    'pending',
    'awaiting_prerequisites',
    'sent',
    'partial',
    'skipped_no_provider',
    'failed'
  ) NOT NULL DEFAULT 'pending';

-- 2. Add auto_dispatch_when_ready flag on appointment_assessment_dispatches
SET @precheck_auto_ready = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'appointment_assessment_dispatches'
    AND COLUMN_NAME = 'auto_dispatch_when_ready'
);
SET @sql_auto_ready = IF(
  @precheck_auto_ready = 0,
  'ALTER TABLE appointment_assessment_dispatches ADD COLUMN auto_dispatch_when_ready TINYINT(1) NOT NULL DEFAULT 0 AFTER dispatch_status',
  'SELECT 1'
);
PREPARE stmt_auto_ready FROM @sql_auto_ready;
EXECUTE stmt_auto_ready;
DEALLOCATE PREPARE stmt_auto_ready;

-- 3. Add auto_dispatch_channels_json on appointment_assessment_dispatches
SET @precheck_auto_channels = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'appointment_assessment_dispatches'
    AND COLUMN_NAME = 'auto_dispatch_channels_json'
);
SET @sql_auto_channels = IF(
  @precheck_auto_channels = 0,
  'ALTER TABLE appointment_assessment_dispatches ADD COLUMN auto_dispatch_channels_json JSON NULL AFTER auto_dispatch_when_ready',
  'SELECT 1'
);
PREPARE stmt_auto_channels FROM @sql_auto_channels;
EXECUTE stmt_auto_channels;
DEALLOCATE PREPARE stmt_auto_channels;

-- 4. Add ai_analysis_status on patient_assessments
SET @precheck_ai_status = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'patient_assessments'
    AND COLUMN_NAME = 'ai_analysis_status'
);
SET @sql_ai_status = IF(
  @precheck_ai_status = 0,
  "ALTER TABLE patient_assessments ADD COLUMN ai_analysis_status ENUM('pending', 'awaiting_prerequisites', 'dispatched', 'failed') NOT NULL DEFAULT 'pending' AFTER sync_status_json",
  'SELECT 1'
);
PREPARE stmt_ai_status FROM @sql_ai_status;
EXECUTE stmt_ai_status;
DEALLOCATE PREPARE stmt_ai_status;

-- 5. Index held AI analyses by appointment_id
SET @precheck_idx_ai_hold = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'patient_assessments'
    AND INDEX_NAME = 'idx_assessment_ai_hold'
);
SET @sql_idx_ai_hold = IF(
  @precheck_idx_ai_hold = 0,
  'ALTER TABLE patient_assessments ADD INDEX idx_assessment_ai_hold (appointment_id, ai_analysis_status)',
  'SELECT 1'
);
PREPARE stmt_idx_ai_hold FROM @sql_idx_ai_hold;
EXECUTE stmt_idx_ai_hold;
DEALLOCATE PREPARE stmt_idx_ai_hold;

-- 6. Seed default dispatchRequirements on evu5SnvQzaus (Primary Nutritional Assessment)
UPDATE assessment_forms
SET form_schema_json = JSON_SET(
  COALESCE(form_schema_json, JSON_OBJECT()),
  '$.dispatchRequirements',
  JSON_EXTRACT(
    '{"rules":[{"modalities":["physical-clinic"],"requiredKeys":["weightKg","heightCm"],"omitUrlKeys":["weightKg","heightCm","bmi"],"blockDispatch":true,"holdAiAnalysisIfMissing":true}]}',
    '$'
  )
)
WHERE form_id = 'evu5SnvQzaus';
