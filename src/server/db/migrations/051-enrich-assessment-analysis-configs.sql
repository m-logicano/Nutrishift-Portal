-- Migration 051: Enrich DB-driven form_schema_json.analysisConfig for all 3 clinical assessment forms
-- Preserves existing sections and prefillBindings while adding uiPanels and clinicalDirectives.
-- Uses JSON_EXTRACT(..., '$') for MariaDB + MySQL compatibility without string-escaping issues.

UPDATE assessment_forms
SET
  form_schema_json = JSON_SET(
    form_schema_json,
    '$.analysisConfig.uiPanels',
    JSON_EXTRACT('{"showOverallTriage":true,"showPriorityActions":true,"showClinicalDataQuality":true,"showCalculatedMetrics":true,"showSectionSummary":false}', '$'),
    '$.analysisConfig.clinicalDirectives',
    JSON_EXTRACT('{"guidelines":["AND/NCP","ESPEN","ADA","WHO BMI","Mifflin-St Jeor"],"kpiFocus":["BMI_CLASS","IBW_ADJBW_PROTEIN_DOSING","MIFFLIN_BMR_TDEE","YOYO_CYCLING_AMPLITUDE","DRUG_NUTRIENT_INTERACTIONS","HYDRATION_GAP"],"safetyRules":["Enforce hard allergen exclusions from allergiesSummary","Flag insulin/sulfonylurea hypoglycemia risk before carb reduction","Audit takingHerbs and bariatric/cholecystectomy history"]}', '$')
  ),
  updated_by = 'migration_051'
WHERE form_id = 'evu5SnvQzaus';

UPDATE assessment_forms
SET
  form_schema_json = JSON_SET(
    form_schema_json,
    '$.analysisConfig.uiPanels',
    JSON_EXTRACT('{"showOverallTriage":true,"showPriorityActions":true,"showClinicalDataQuality":true,"showCalculatedMetrics":true,"showSectionSummary":false}', '$'),
    '$.analysisConfig.clinicalDirectives',
    JSON_EXTRACT('{"guidelines":["Atwater 4-4-9","AND/ESPEN","WHO Sugar <10%","NOVA","Goldberg EI:BMR"],"kpiFocus":["ATWATER_CALORIE_MACRO_SPLIT","PROTEIN_G_PER_KG","FIBER_DENSITY_25_35G","ADDED_SUGAR_LIMIT","NOCTURNAL_SKEW_GT_40PCT","EI_BMR_UNDERREPORTING_CHECK"],"safetyRules":["Never prescribe items listed in dislikedFoods or allergiesNotes","Respect digestiveSymptoms (no acid/vinegar in gastritis, low-FODMAP in IBS-D)","Preserve Ramadan/fasting slot rules without mislabeling nocturnal intake"]}', '$')
  ),
  updated_by = 'migration_051'
WHERE form_id = 'nutrishift-food-recall-72h';

UPDATE assessment_forms
SET
  form_schema_json = JSON_SET(
    form_schema_json,
    '$.analysisConfig.uiPanels',
    JSON_EXTRACT('{"showOverallTriage":true,"showPriorityActions":true,"showClinicalDataQuality":true,"showCalculatedMetrics":false,"showSectionSummary":false}', '$'),
    '$.analysisConfig.clinicalDirectives',
    JSON_EXTRACT('{"guidelines":["KDIGO Renal/Hydration","Rome IV / ACG GI","AND Anemia & Bone Workup"],"kpiFocus":["ANEMIA_BURDEN_SCORE","MSK_VITD_ELECTROLYTE_PATTERN","GI_MOTILITY_PHENOTYPE","URINE_HYDRATION_COLOR_INDEX","CROSS_SYSTEM_MALABSORPTION_CLUSTER"],"safetyRules":["Flag brown urine or dysuria for urgent Urinalysis/RFT medical referral","Screen anemia + diarrhea + bone pain cluster for celiac/malabsorption","Require ferritin/CBC/B12/TSH labs before therapeutic iron dosing"]}', '$')
  ),
  updated_by = 'migration_051'
WHERE form_id = 'aevNFNY2Gcus';
