-- Migration 038: Multi-Scope Food Recall Extensions (Feature 085)
-- Extends patient_assessments enum to support 'food_recall' and adds indexed recall_scope column.

ALTER TABLE patient_assessments
  MODIFY COLUMN assessment_type ENUM(
    'intake',
    'weekly_checkin',
    'monthly_reassessment',
    'food_recall'
  ) NOT NULL DEFAULT 'intake';

ALTER TABLE patient_assessments
  ADD COLUMN recall_scope VARCHAR(16) DEFAULT NULL
  COMMENT 'Food recall scope: 24-h, 72-h, 1-week, custom. NULL for non-recall assessments.';

CREATE INDEX idx_patient_assessments_recall_scope
  ON patient_assessments (patient_id, assessment_type, recall_scope, submitted_at);

-- 2. Seed Assessment Form: Dietary Food Recall (72-Hour) into assessment_forms catalog
INSERT INTO assessment_forms (
  form_id, form_kind, title_ar, title_en, description_ar, description_en,
  platform, base_url, url_params_json, erpnext_template_name, form_schema_json,
  schema_adapter_key, allow_multiple_per_appointment, is_default_fallback,
  is_active, sort_order, updated_by
) VALUES (
  'nutrishift-food-recall-72h',
  'external',
  'استدعاء الوجبات الغذائية (72 ساعة)',
  'Dietary Food Recall (72-Hour)',
  'استمارة استدعاء وتسجيل الوجبات الغذائية على مدار 3 أيام لتقييم السعرات وتوزيع الماكروز والعادات التغذوية.',
  'Comprehensive 3-day dietary food recall questionnaire to assess daily calories, macronutrient split, and clinical nutrition patterns.',
  'fillout',
  'https://forms.fillout.com/t/nutrishift-food-recall-72h',
  JSON_OBJECT('codeKey', 'code', 'appointmentKey', 'appointment', 'phoneKey', 'phone', 'nameKey', 'name'),
  'Nutrition Assessment Template',
  JSON_OBJECT(
    'schemaVersion', 'food_recall_v1',
    'recallScope', '72-h',
    'totalExpectedDays', 3,
    'sections', JSON_ARRAY(
      JSON_OBJECT(
        'id', 'day_1_recall',
        'titleAr', 'استدعاء وجبات اليوم الأول',
        'titleEn', 'Day 1 Food Recall',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'breakfast', 'labelAr', 'الإفطار', 'labelEn', 'Breakfast', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'lunch', 'labelAr', 'الغداء', 'labelEn', 'Lunch', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'dinner', 'labelAr', 'العشاء', 'labelEn', 'Dinner', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'snacks', 'labelAr', 'وجبات خفيفة وسناكس', 'labelEn', 'Snacks', 'type', 'textarea', 'required', false, 'icon', 'Apple')
        )
      ),
      JSON_OBJECT(
        'id', 'day_2_recall',
        'titleAr', 'استدعاء وجبات اليوم الثاني',
        'titleEn', 'Day 2 Food Recall',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'breakfast', 'labelAr', 'الإفطار', 'labelEn', 'Breakfast', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'lunch', 'labelAr', 'الغداء', 'labelEn', 'Lunch', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'dinner', 'labelAr', 'العشاء', 'labelEn', 'Dinner', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'snacks', 'labelAr', 'وجبات خفيفة وسناكس', 'labelEn', 'Snacks', 'type', 'textarea', 'required', false, 'icon', 'Apple')
        )
      ),
      JSON_OBJECT(
        'id', 'day_3_recall',
        'titleAr', 'استدعاء وجبات اليوم الثالث',
        'titleEn', 'Day 3 Food Recall',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'breakfast', 'labelAr', 'الإفطار', 'labelEn', 'Breakfast', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'lunch', 'labelAr', 'الغداء', 'labelEn', 'Lunch', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'dinner', 'labelAr', 'العشاء', 'labelEn', 'Dinner', 'type', 'textarea', 'required', false, 'icon', 'Utensils'),
          JSON_OBJECT('id', 'snacks', 'labelAr', 'وجبات خفيفة وسناكس', 'labelEn', 'Snacks', 'type', 'textarea', 'required', false, 'icon', 'Apple')
        )
      )
    )
  ),
  'food_recall_v1',
  1,
  0,
  1,
  30,
  'system_migration'
) ON DUPLICATE KEY UPDATE
  title_ar = VALUES(title_ar),
  title_en = VALUES(title_en),
  description_ar = VALUES(description_ar),
  description_en = VALUES(description_en),
  schema_adapter_key = VALUES(schema_adapter_key),
  allow_multiple_per_appointment = VALUES(allow_multiple_per_appointment),
  is_active = VALUES(is_active),
  sort_order = VALUES(sort_order);

-- 3. Seed Assignment Rule: Manual Send on Doctor/Dietitian Request
INSERT INTO assessment_assignment_rules (
  id, form_id, rule_name, assignment_mode, match_scope, match_value,
  priority, trigger_timing, dispatch_channels_json, is_active, updated_by
) VALUES (
  'rule_seed_food_recall_manual_send',
  'nutrishift-food-recall-72h',
  'استدعاء الوجبات (72 ساعة) — إرسال يدوي عند طلب الطبيب أو أخصائي التغذية',
  'manual_only',
  'all_appointments',
  NULL,
  50,
  'manual',
  JSON_ARRAY('whatsapp'),
  1,
  'system_migration'
) ON DUPLICATE KEY UPDATE
  rule_name = VALUES(rule_name),
  assignment_mode = VALUES(assignment_mode),
  priority = VALUES(priority),
  trigger_timing = VALUES(trigger_timing),
  dispatch_channels_json = VALUES(dispatch_channels_json),
  is_active = VALUES(is_active);
