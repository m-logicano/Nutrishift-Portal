-- Migration 046: Update Arabic titles for primary nutritional assessment and 3-day food recall forms

UPDATE assessment_forms
SET title_ar = 'تقييم حالة التغذية الأساسي',
    updated_by = 'migration_046'
WHERE form_id = 'evu5SnvQzaus';

UPDATE assessment_forms
SET title_ar = 'جدول تذكر الاكل في 3 ايام ماضية',
    updated_by = 'migration_046'
WHERE form_id = 'nutrishift-food-recall-72h';

UPDATE assessment_assignment_rules
SET rule_name = CASE
    WHEN id = 'rule_seed_consultation_auto' THEN 'كشف عيادة أولي — إرفاق تقييم حالة التغذية الأساسي وإرسال يدوي'
    WHEN id = 'rule_seed_online_program_auto' THEN 'متابعة أونلاين — إرفاق تقييم حالة التغذية الأساسي وإرسال يدوي'
    WHEN id = 'rule_seed_follow_up_attach' THEN 'متابعة عيادة — إرفاق تقييم حالة التغذية الأساسي وإرسال يدوي'
    WHEN id = 'rule_seed_package_session_attach' THEN 'جلسة باقة — إرفاق تقييم حالة التغذية الأساسي وإرسال يدوي'
    ELSE rule_name
  END,
  updated_by = 'migration_046'
WHERE id IN (
  'rule_seed_consultation_auto',
  'rule_seed_online_program_auto',
  'rule_seed_follow_up_attach',
  'rule_seed_package_session_attach'
);
