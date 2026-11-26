-- Migration 042: Seed 3-Symptoms Complaint Fillout Form & Auto-Attach Rule
-- Feature: 089-symptoms-complaint-form

-- 1. Upsert the 3-Symptoms Complaint Form into assessment_forms
INSERT INTO assessment_forms (
  form_id,
  form_kind,
  title_ar,
  title_en,
  description_ar,
  description_en,
  platform,
  base_url,
  url_params_json,
  erpnext_template_name,
  form_schema_json,
  schema_adapter_key,
  allow_multiple_per_appointment,
  is_default_fallback,
  is_active,
  sort_order,
  updated_by
) VALUES (
  'aevNFNY2Gcus',
  'external',
  'استمارة الأعراض والشكاوى الرئيسية (3 أعراض)',
  '3-Symptoms & Chief Complaints Intake',
  'استمارة مخصصة لتقييم أهم 3 شكاوى إكلينيكية وأعراض يواجهها المريض مع قياس شدتها ومدتها.',
  'Focused clinical intake questionnaire capturing up to 3 chief complaints, severity, duration, and aggravating factors.',
  'fillout',
  'https://forms.fillout.com/t/aevNFNY2Gcus',
  JSON_OBJECT(
    'codeKey', 'code',
    'appointmentKey', 'appointment',
    'phoneKey', 'phone',
    'nameKey', 'name'
  ),
  'Nutrition Assessment Template',
  JSON_OBJECT(
    'schemaVersion', 'symptoms_complaint_v1',
    'maxComplaints', 3
  ),
  'symptoms_complaint_v1',
  1,
  0,
  1,
  30,
  'system_migration_042'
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

-- 2. Upsert the auto_attach_manual_send rule for follow-up appointments
INSERT INTO assessment_assignment_rules (
  id,
  form_id,
  rule_name,
  assignment_mode,
  match_scope,
  match_value,
  priority,
  trigger_timing,
  dispatch_channels_json,
  is_active,
  updated_by
) VALUES (
  'rule_seed_symptoms_follow_up_attach',
  'aevNFNY2Gcus',
  'متابعة عيادة — إرفاق استمارة الأعراض الـ 3 وإرسال عند الطلب',
  'auto_attach_manual_send',
  'service_type',
  'follow_up',
  30,
  'on_booking',
  JSON_ARRAY('whatsapp'),
  1,
  'system_migration_042'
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
