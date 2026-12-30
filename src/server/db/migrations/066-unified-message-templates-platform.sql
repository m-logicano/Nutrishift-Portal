-- Migration: 066-unified-message-templates-platform.sql
-- Promotes communication_message_templates into the canonical Single Source of Truth
-- with system keys, module ownership, direction, per-channel overrides, immutable revisions,
-- template attribution on communication_messages, and assessment_forms.default_template_id.

SET @dbname = DATABASE();

-- 1. Extend communication_message_templates
SET @c1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'template_key');
SET @s1 = IF(@c1 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN template_key VARCHAR(96) NULL AFTER slug', 'SELECT 1');
PREPARE stmt1 FROM @s1; EXECUTE stmt1; DEALLOCATE PREPARE stmt1;

SET @i1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND INDEX_NAME = 'uq_comm_tpl_tenant_key');
SET @si1 = IF(@i1 = 0, 'ALTER TABLE communication_message_templates ADD UNIQUE KEY uq_comm_tpl_tenant_key (tenant_id, template_key)', 'SELECT 1');
PREPARE stmt_i1 FROM @si1; EXECUTE stmt_i1; DEALLOCATE PREPARE stmt_i1;

SET @c2 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'is_system');
SET @s2 = IF(@c2 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN is_system TINYINT(1) NOT NULL DEFAULT 0 AFTER template_key', 'SELECT 1');
PREPARE stmt2 FROM @s2; EXECUTE stmt2; DEALLOCATE PREPARE stmt2;

SET @c3 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'owner_module');
SET @s3 = IF(@c3 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN owner_module VARCHAR(48) NOT NULL DEFAULT ''communications'' AFTER is_system', 'SELECT 1');
PREPARE stmt3 FROM @s3; EXECUTE stmt3; DEALLOCATE PREPARE stmt3;

SET @c4 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'direction');
SET @s4 = IF(@c4 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN direction ENUM(''outbound_clinic_to_patient'', ''inbound_patient_to_clinic'') NOT NULL DEFAULT ''outbound_clinic_to_patient'' AFTER owner_module', 'SELECT 1');
PREPARE stmt4 FROM @s4; EXECUTE stmt4; DEALLOCATE PREPARE stmt4;

SET @c5 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'required_variables_json');
SET @s5 = IF(@c5 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN required_variables_json JSON NULL AFTER variables_hint_json', 'SELECT 1');
PREPARE stmt5 FROM @s5; EXECUTE stmt5; DEALLOCATE PREPARE stmt5;

SET @c6 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'meta_language_map_json');
SET @s6 = IF(@c6 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN meta_language_map_json JSON NULL AFTER meta_template_name', 'SELECT 1');
PREPARE stmt6 FROM @s6; EXECUTE stmt6; DEALLOCATE PREPARE stmt6;

SET @c7 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND COLUMN_NAME = 'meta_variable_order_json');
SET @s7 = IF(@c7 = 0, 'ALTER TABLE communication_message_templates ADD COLUMN meta_variable_order_json JSON NULL AFTER meta_language_map_json', 'SELECT 1');
PREPARE stmt7 FROM @s7; EXECUTE stmt7; DEALLOCATE PREPARE stmt7;

SET @i2 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_message_templates' AND INDEX_NAME = 'idx_comm_tpl_module_dir');
SET @si2 = IF(@i2 = 0, 'ALTER TABLE communication_message_templates ADD INDEX idx_comm_tpl_module_dir (tenant_id, owner_module, direction, is_active)', 'SELECT 1');
PREPARE stmt_i2 FROM @si2; EXECUTE stmt_i2; DEALLOCATE PREPARE stmt_i2;

-- 2. Per-channel template overrides
CREATE TABLE IF NOT EXISTS communication_template_channel_overrides (
  id VARCHAR(64) PRIMARY KEY,
  template_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  channel ENUM('whatsapp', 'email', 'sms', 'telegram', 'in_app') NOT NULL,
  format_mode ENUM('plain_text', 'rich_html') NOT NULL DEFAULT 'plain_text',
  subject_ar VARCHAR(255) NULL,
  subject_en VARCHAR(255) NULL,
  body_ar MEDIUMTEXT NULL,
  body_en MEDIUMTEXT NULL,
  meta_template_name VARCHAR(128) NULL,
  meta_language_ar VARCHAR(24) NULL,
  meta_language_en VARCHAR(24) NULL,
  meta_variable_order_json JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(120) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tpl_override_channel (template_id, channel),
  INDEX idx_tpl_override_tenant (tenant_id, template_id),
  CONSTRAINT fk_tpl_override_template
    FOREIGN KEY (template_id) REFERENCES communication_message_templates(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Immutable template revisions audit & rollback history
CREATE TABLE IF NOT EXISTS communication_template_revisions (
  id VARCHAR(64) PRIMARY KEY,
  template_id VARCHAR(64) NOT NULL,
  tenant_id VARCHAR(64) NOT NULL,
  version INT NOT NULL,
  snapshot_json JSON NOT NULL,
  changed_fields_json JSON NOT NULL,
  change_reason VARCHAR(500) NULL,
  actor_id VARCHAR(120) NOT NULL,
  actor_role VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tpl_rev_version (template_id, version),
  INDEX idx_tpl_rev_lookup (tenant_id, template_id, version),
  CONSTRAINT fk_tpl_rev_template
    FOREIGN KEY (template_id) REFERENCES communication_message_templates(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Link assessment_forms.default_template_id
SET @af1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'assessment_forms' AND COLUMN_NAME = 'default_template_id');
SET @saf1 = IF(@af1 = 0, 'ALTER TABLE assessment_forms ADD COLUMN default_template_id VARCHAR(64) NULL', 'SELECT 1');
PREPARE stmt_af1 FROM @saf1; EXECUTE stmt_af1; DEALLOCATE PREPARE stmt_af1;

SET @afi1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'assessment_forms' AND INDEX_NAME = 'idx_assess_form_tpl');
SET @safi1 = IF(@afi1 = 0, 'ALTER TABLE assessment_forms ADD INDEX idx_assess_form_tpl (default_template_id)', 'SELECT 1');
PREPARE stmt_afi1 FROM @safi1; EXECUTE stmt_afi1; DEALLOCATE PREPARE stmt_afi1;

-- 5. Template provenance columns on communication_messages
SET @cm1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_messages' AND COLUMN_NAME = 'template_id');
SET @scm1 = IF(@cm1 = 0, 'ALTER TABLE communication_messages ADD COLUMN template_id VARCHAR(64) NULL AFTER metadata_json', 'SELECT 1');
PREPARE stmt_cm1 FROM @scm1; EXECUTE stmt_cm1; DEALLOCATE PREPARE stmt_cm1;

SET @cm2 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_messages' AND COLUMN_NAME = 'template_key');
SET @scm2 = IF(@cm2 = 0, 'ALTER TABLE communication_messages ADD COLUMN template_key VARCHAR(96) NULL AFTER template_id', 'SELECT 1');
PREPARE stmt_cm2 FROM @scm2; EXECUTE stmt_cm2; DEALLOCATE PREPARE stmt_cm2;

SET @cm3 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_messages' AND COLUMN_NAME = 'template_version');
SET @scm3 = IF(@cm3 = 0, 'ALTER TABLE communication_messages ADD COLUMN template_version INT NULL AFTER template_key', 'SELECT 1');
PREPARE stmt_cm3 FROM @scm3; EXECUTE stmt_cm3; DEALLOCATE PREPARE stmt_cm3;

SET @cmi1 = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'communication_messages' AND INDEX_NAME = 'idx_comm_msg_template');
SET @scmi1 = IF(@cmi1 = 0, 'ALTER TABLE communication_messages ADD INDEX idx_comm_msg_template (tenant_id, template_id)', 'SELECT 1');
PREPARE stmt_cmi1 FROM @scmi1; EXECUTE stmt_cmi1; DEALLOCATE PREPARE stmt_cmi1;
