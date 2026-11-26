-- Migration 040: Seed Google Forms Food Recall & Auto-Attach Manual-Send Assignment Rule
-- Feature: 087-food-recall-google-form-portal-integration

-- 1. Ensure platform ENUM contains 'google_forms' (from migration 039)
ALTER TABLE assessment_forms 
  MODIFY COLUMN platform ENUM('fillout', 'tally', 'google_forms', 'internal') NOT NULL DEFAULT 'fillout';

-- 2. Upsert the live 72-Hour Food Recall Google Form into assessment_forms
INSERT INTO assessment_forms (
  form_id, form_kind, title_ar, title_en, description_ar, description_en,
  platform, base_url, url_params_json, erpnext_template_name, form_schema_json,
  schema_adapter_key, allow_multiple_per_appointment, is_default_fallback,
  is_active, sort_order, updated_by
) VALUES (
  'nutrishift-food-recall-72h',
  'external',
  'جدول الاسترجاع الغذائي لـ 72 ساعة | عيادات نيوترشيفت (72-Hour Food Recall)',
  'Dietary Food Recall (72-Hour)',
  'استمارة تسجيل الوجبات الغذائية لـ 3 أيام لحساب السعرات وتوزيع الماكروز والعادات التغذوية بدقة.',
  'Comprehensive 3-day dietary food recall questionnaire to assess daily calories, macronutrient split, and clinical nutrition patterns.',
  'google_forms',
  'https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform',
  JSON_OBJECT(
    'nameKey', 'entry.1c90b87f',
    'phoneKey', 'entry.33728e0c',
    'codeKey', 'entry.25e2f1d5',
    'appointmentKey', 'entry.133b97fc'
  ),
  'Nutrition Assessment Template',
  JSON_OBJECT(
    'schemaVersion', 'food_recall_v1',
    'recallScope', '72-h',
    'totalExpectedDays', 3,
    'googleFormId', '1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w'
  ),
  'food_recall_v1',
  1,
  0,
  1,
  20,
  'system_migration_040'
) ON DUPLICATE KEY UPDATE
  title_ar = VALUES(title_ar),
  title_en = VALUES(title_en),
  description_ar = VALUES(description_ar),
  description_en = VALUES(description_en),
  platform = VALUES(platform),
  base_url = VALUES(base_url),
  url_params_json = VALUES(url_params_json),
  schema_adapter_key = VALUES(schema_adapter_key),
  allow_multiple_per_appointment = VALUES(allow_multiple_per_appointment),
  is_active = VALUES(is_active),
  sort_order = VALUES(sort_order),
  updated_by = VALUES(updated_by);

-- 3. Deactivate or clean up any legacy manual_only seed rule for this form
UPDATE assessment_assignment_rules
SET is_active = 0
WHERE id = 'rule_seed_food_recall_manual_send' AND form_id = 'nutrishift-food-recall-72h';

-- 4. Upsert the auto_attach_manual_send rule for registered patients / all appointments
INSERT INTO assessment_assignment_rules (
  id, form_id, rule_name, assignment_mode, match_scope, match_value,
  priority, trigger_timing, dispatch_channels_json, is_active, updated_by
) VALUES (
  'rule_seed_food_recall_auto_attach',
  'nutrishift-food-recall-72h',
  'استدعاء الوجبات (72 ساعة) — إرفاق تلقائي بالموعد وإرسال يدوي',
  'auto_attach_manual_send',
  'all_appointments',
  NULL,
  20,
  'on_booking',
  JSON_ARRAY('whatsapp'),
  1,
  'system_migration_040'
) ON DUPLICATE KEY UPDATE
  rule_name = VALUES(rule_name),
  assignment_mode = VALUES(assignment_mode),
  match_scope = VALUES(match_scope),
  match_value = VALUES(match_value),
  priority = VALUES(priority),
  trigger_timing = VALUES(trigger_timing),
  dispatch_channels_json = VALUES(dispatch_channels_json),
  is_active = VALUES(is_active),
  updated_by = VALUES(updated_by);
