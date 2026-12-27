-- Migration 064: Make email optional on 3-Symptoms & Chief Complaints form (aevNFNY2Gcus).
-- Identity matching uses patient code first; phone/email fallback matches require staff review.

UPDATE assessment_forms
SET
  form_schema_json = JSON_SET(form_schema_json, '$.sections[0].fields[2].required', false),
  updated_by = 'migration_064'
WHERE form_id = 'aevNFNY2Gcus'
  AND JSON_UNQUOTE(JSON_EXTRACT(form_schema_json, '$.sections[0].fields[2].id')) = 'email';
