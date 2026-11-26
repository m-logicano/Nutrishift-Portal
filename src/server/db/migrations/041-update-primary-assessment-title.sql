-- Migration 041: Update Primary Assessment Title to Primary Nutritional Assessment
-- تقييم الحالة التغذوية الأساسي

UPDATE assessment_forms
SET title_ar = 'تقييم الحالة التغذوية الأساسي',
    title_en = 'Primary Nutritional Assessment',
    updated_by = 'system_migration_041'
WHERE form_id = 'evu5SnvQzaus';
