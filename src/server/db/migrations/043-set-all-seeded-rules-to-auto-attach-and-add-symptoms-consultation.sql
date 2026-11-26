-- Migration 043: Set all seeded assessment rules to auto_attach_manual_send and add symptoms consultation rule

-- 1. Update all existing seeded rules to auto_attach_manual_send
UPDATE assessment_assignment_rules
SET 
  assignment_mode = 'auto_attach_manual_send',
  rule_name = CASE 
    WHEN id = 'rule_seed_consultation_auto' THEN 'كشف عيادة أولي — إرفاق تقييم الحالة التغذوية الأساسي وإرسال يدوي'
    WHEN id = 'rule_seed_online_program_auto' THEN 'متابعة أونلاين — إرفاق تقييم الحالة التغذوية الأساسي وإرسال يدوي'
    ELSE rule_name
  END,
  updated_by = 'migration_043'
WHERE id IN (
  'rule_seed_consultation_auto',
  'rule_seed_online_program_auto',
  'rule_seed_follow_up_attach',
  'rule_seed_package_session_attach',
  'rule_seed_food_recall_auto_attach',
  'rule_seed_symptoms_follow_up_attach'
);

-- 2. Insert rule_seed_symptoms_consultation_attach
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
  'rule_seed_symptoms_consultation_attach',
  'aevNFNY2Gcus',
  'كشف عيادة أولي — إرفاق استمارة الأعراض الـ 3 وإرسال عند الطلب',
  'auto_attach_manual_send',
  'service_type',
  'consultation',
  30,
  'on_booking',
  JSON_ARRAY('whatsapp'),
  1,
  'migration_043'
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
