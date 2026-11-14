-- Migration 035: Assessment Forms Catalog, Dynamic Assignment Rules & Multi-Form Dispatches (Feature 061)
-- Stores form definitions, assignment rules, and alters appointment_assessment_dispatches to support multiple forms per appointment.

SET @dbname = DATABASE();

-- 1. Create assessment_forms table
CREATE TABLE IF NOT EXISTS assessment_forms (
  form_id VARCHAR(64) PRIMARY KEY,
  form_kind ENUM('external', 'internal') NOT NULL DEFAULT 'external',
  title_ar VARCHAR(160) NOT NULL,
  title_en VARCHAR(160) NOT NULL,
  description_ar TEXT NULL,
  description_en TEXT NULL,
  platform ENUM('fillout', 'tally', 'internal') NOT NULL DEFAULT 'fillout',
  base_url VARCHAR(512) NOT NULL,
  url_params_json JSON NOT NULL,
  erpnext_template_name VARCHAR(140) NULL,
  form_schema_json JSON NULL,
  schema_adapter_key VARCHAR(64) NOT NULL DEFAULT 'generic_qa_v1',
  allow_multiple_per_appointment TINYINT(1) NOT NULL DEFAULT 0,
  is_default_fallback TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 100,
  updated_by VARCHAR(140) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_forms_active_sort (is_active, sort_order),
  INDEX idx_forms_kind (form_kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Create assessment_assignment_rules table
CREATE TABLE IF NOT EXISTS assessment_assignment_rules (
  id VARCHAR(64) PRIMARY KEY,
  form_id VARCHAR(64) NOT NULL,
  rule_name VARCHAR(160) NOT NULL,
  assignment_mode ENUM('auto_on_booking', 'auto_attach_manual_send', 'manual_only') NOT NULL,
  match_scope ENUM('all_appointments', 'service_type', 'service_id', 'appointment_modality', 'appointment_type') NOT NULL,
  match_value VARCHAR(140) NULL,
  priority INT NOT NULL DEFAULT 100,
  trigger_timing ENUM('on_booking', 'on_check_in', 'manual') NOT NULL DEFAULT 'on_booking',
  dispatch_channels_json JSON NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(140) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rules_eval (is_active, priority),
  INDEX idx_rules_form (form_id),
  UNIQUE KEY uq_rule_identity (form_id, match_scope, match_value, assignment_mode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Alter appointment_assessment_dispatches for multi-form instances and provenance

-- Column: assignment_source
SET @precheck_source = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'appointment_assessment_dispatches' AND COLUMN_NAME = 'assignment_source');
SET @sql_source = IF(@precheck_source = 0, "ALTER TABLE appointment_assessment_dispatches ADD COLUMN assignment_source ENUM('rule_auto', 'manual_staff', 'webhook_unscheduled', 'seed_backfill') NOT NULL DEFAULT 'rule_auto' AFTER form_id", 'SELECT 1');
PREPARE stmt_source FROM @sql_source;
EXECUTE stmt_source;
DEALLOCATE PREPARE stmt_source;

-- Column: assignment_rule_id
SET @precheck_rule_id = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'appointment_assessment_dispatches' AND COLUMN_NAME = 'assignment_rule_id');
SET @sql_rule_id = IF(@precheck_rule_id = 0, 'ALTER TABLE appointment_assessment_dispatches ADD COLUMN assignment_rule_id VARCHAR(64) NULL AFTER assignment_source', 'SELECT 1');
PREPARE stmt_rule_id FROM @sql_rule_id;
EXECUTE stmt_rule_id;
DEALLOCATE PREPARE stmt_rule_id;

-- Column: assigned_by
SET @precheck_assigned_by = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'appointment_assessment_dispatches' AND COLUMN_NAME = 'assigned_by');
SET @sql_assigned_by = IF(@precheck_assigned_by = 0, 'ALTER TABLE appointment_assessment_dispatches ADD COLUMN assigned_by VARCHAR(140) NULL AFTER assignment_rule_id', 'SELECT 1');
PREPARE stmt_assigned_by FROM @sql_assigned_by;
EXECUTE stmt_assigned_by;
DEALLOCATE PREPARE stmt_assigned_by;

-- Drop legacy single-column UNIQUE index on appointment_id if present
SET @drop_uniq_appt = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'appointment_assessment_dispatches' AND INDEX_NAME = 'appointment_id' AND NON_UNIQUE = 0);
SET @sql_drop_uniq = IF(@drop_uniq_appt > 0, 'ALTER TABLE appointment_assessment_dispatches DROP INDEX appointment_id', 'SELECT 1');
PREPARE stmt_drop_uniq FROM @sql_drop_uniq;
EXECUTE stmt_drop_uniq;
DEALLOCATE PREPARE stmt_drop_uniq;

-- Add composite unique index uq_appt_form (appointment_id, form_id)
SET @precheck_uq_form = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'appointment_assessment_dispatches' AND INDEX_NAME = 'uq_appt_form');
SET @sql_uq_form = IF(@precheck_uq_form = 0, 'ALTER TABLE appointment_assessment_dispatches ADD UNIQUE KEY uq_appt_form (appointment_id, form_id)', 'SELECT 1');
PREPARE stmt_uq_form FROM @sql_uq_form;
EXECUTE stmt_uq_form;
DEALLOCATE PREPARE stmt_uq_form;

-- Add lookup index idx_appt_dispatch_lookup (appointment_id)
SET @precheck_idx_lookup = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'appointment_assessment_dispatches' AND INDEX_NAME = 'idx_appt_dispatch_lookup');
SET @sql_idx_lookup = IF(@precheck_idx_lookup = 0, 'ALTER TABLE appointment_assessment_dispatches ADD INDEX idx_appt_dispatch_lookup (appointment_id)', 'SELECT 1');
PREPARE stmt_idx_lookup FROM @sql_idx_lookup;
EXECUTE stmt_idx_lookup;
DEALLOCATE PREPARE stmt_idx_lookup;
