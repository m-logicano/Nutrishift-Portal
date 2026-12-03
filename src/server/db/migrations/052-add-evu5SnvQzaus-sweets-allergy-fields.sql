-- Migration 052: Add previously unmapped Fillout fields (sweetsFrequency, allergiesDetails)
-- to evu5SnvQzaus authoritative form_schema_json so AI analysis and UI reference them natively.

UPDATE assessment_forms
SET
  form_schema_json = JSON_ARRAY_APPEND(
    form_schema_json,
    '$.sections[2].fields',
    JSON_EXTRACT('{"id":"sweetsFrequency","labelAr":"تكرار تناول الحلويات","labelEn":"Sweets Frequency","originalQuestionAr":"بتاكل حلويات كل اد ايه ؟","type":"text","required":false,"icon":"Cookie"}', '$')
  ),
  updated_by = 'migration_052'
WHERE form_id = 'evu5SnvQzaus'
  AND JSON_EXTRACT(form_schema_json, '$.sections[2].id') = 'eating_behavior'
  AND JSON_SEARCH(form_schema_json, 'one', 'sweetsFrequency') IS NULL;

UPDATE assessment_forms
SET
  form_schema_json = JSON_ARRAY_APPEND(
    form_schema_json,
    '$.sections[6].fields',
    JSON_EXTRACT('{"id":"allergiesDetails","labelAr":"تفاصيل الحساسية","labelEn":"Allergy Details","originalQuestionAr":"ايه الحساسية اللي عندك (حدد)","type":"textarea","required":false,"icon":"ShieldAlert"}', '$')
  ),
  updated_by = 'migration_052'
WHERE form_id = 'evu5SnvQzaus'
  AND JSON_EXTRACT(form_schema_json, '$.sections[6].id') = 'medical_history'
  AND JSON_SEARCH(form_schema_json, 'one', 'allergiesDetails') IS NULL;
