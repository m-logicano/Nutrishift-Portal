-- Migration 065: Assessment Private Conclusions, Public Recommendations & Seeded Template
-- Strictly additive and idempotent.
-- Delivery tracking is stored authoritatively in communication_messages (correlation_id = patient_assessments.id, source_module = 'assessments').

SET @dbname = DATABASE();

-- 1. Add private_conclusions (clinician-only internal notes; never sent to patients)
SET @col_private_conclusions = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'patient_assessments'
    AND COLUMN_NAME = 'private_conclusions'
);
SET @sql_private_conclusions = IF(
  @col_private_conclusions = 0,
  'ALTER TABLE patient_assessments ADD COLUMN private_conclusions TEXT NULL AFTER staff_notes',
  'SELECT 1'
);
PREPARE stmt_private_conclusions FROM @sql_private_conclusions;
EXECUTE stmt_private_conclusions;
DEALLOCATE PREPARE stmt_private_conclusions;

-- 2. Add public_recommendations (patient-facing recommendations)
SET @col_public_recommendations = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'patient_assessments'
    AND COLUMN_NAME = 'public_recommendations'
);
SET @sql_public_recommendations = IF(
  @col_public_recommendations = 0,
  'ALTER TABLE patient_assessments ADD COLUMN public_recommendations TEXT NULL AFTER private_conclusions',
  'SELECT 1'
);
PREPARE stmt_public_recommendations FROM @sql_public_recommendations;
EXECUTE stmt_public_recommendations;
DEALLOCATE PREPARE stmt_public_recommendations;

-- 3. Add conclusions_updated_by
SET @col_conclusions_by = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'patient_assessments'
    AND COLUMN_NAME = 'conclusions_updated_by'
);
SET @sql_conclusions_by = IF(
  @col_conclusions_by = 0,
  'ALTER TABLE patient_assessments ADD COLUMN conclusions_updated_by VARCHAR(140) NULL AFTER public_recommendations',
  'SELECT 1'
);
PREPARE stmt_conclusions_by FROM @sql_conclusions_by;
EXECUTE stmt_conclusions_by;
DEALLOCATE PREPARE stmt_conclusions_by;

-- 4. Add conclusions_updated_at
SET @col_conclusions_at = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @dbname
    AND TABLE_NAME = 'patient_assessments'
    AND COLUMN_NAME = 'conclusions_updated_at'
);
SET @sql_conclusions_at = IF(
  @col_conclusions_at = 0,
  'ALTER TABLE patient_assessments ADD COLUMN conclusions_updated_at DATETIME NULL AFTER conclusions_updated_by',
  'SELECT 1'
);
PREPARE stmt_conclusions_at FROM @sql_conclusions_at;
EXECUTE stmt_conclusions_at;
DEALLOCATE PREPARE stmt_conclusions_at;

-- 5. Idempotently seed the canonical bilingual assessment recommendations template for every active tenant
INSERT IGNORE INTO communication_message_templates (
  id,
  tenant_id,
  category_id,
  slug,
  title_ar,
  title_en,
  supported_channels_json,
  subject_ar,
  subject_en,
  body_ar,
  body_en,
  meta_template_name,
  default_resource_provider_key,
  default_resource_id,
  variables_hint_json,
  is_active,
  version,
  created_by,
  updated_by
)
SELECT
  CONCAT('mtpl_assess_rec_', SUBSTRING(MD5(t.id), 1, 16)),
  t.id,
  (
    SELECT c.id FROM app_resource_categories c
    WHERE c.tenant_id = t.id AND c.slug = 'message-templates'
    LIMIT 1
  ),
  'assessment-public-recommendations',
  'توصيات التقييم الإكلينيكي للمريض',
  'Clinical Assessment Recommendations',
  JSON_ARRAY('whatsapp', 'email', 'telegram', 'sms', 'in_app'),
  'توصيات التقييم الإكلينيكي — {{formTitle}}',
  'Your Clinical Assessment Recommendations — {{formTitle}}',
  CONCAT(
    'أهلاً بحضرتك يا {{salutation}}،\n\n',
    'بناءً على مراجعة {{formTitle}}، إليك أهم التوصيات الإكلينيكية والغذائية المخصصة لك:\n\n',
    '{{recommendations}}\n\n',
    'مع أطيب التمنيات بدوام الصحة — فريق نيوتري شيفت 🌿'
  ),
  CONCAT(
    'Hello {{salutation}},\n\n',
    'Following the clinical review of your {{formTitle}}, here are your personalized recommendations:\n\n',
    '{{recommendations}}\n\n',
    'Wishing you continued health — NutriShift Care Team 🌿'
  ),
  NULL,
  NULL,
  NULL,
  JSON_ARRAY('salutation', 'patientName', 'formTitle', 'recommendations', 'practitionerName', 'assessmentDate'),
  1,
  1,
  'migration_065',
  'migration_065'
FROM portal_tenants t
WHERE t.is_active = 1;
