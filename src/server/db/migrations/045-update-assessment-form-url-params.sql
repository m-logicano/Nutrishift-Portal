-- Migration 045: Move prefill & vitals mappings into form_schema_json and keep url_params_json clean

UPDATE assessment_forms
SET
  url_params_json = JSON_OBJECT(
    'codeKey', 'code',
    'appointmentKey', 'appointment',
    'phoneKey', 'phone',
    'nameKey', 'name'
  ),
  form_schema_json = JSON_OBJECT(
    'prefillBindings', JSON_ARRAY(
      JSON_OBJECT('source', 'patientEmail', 'urlParamKey', 'email'),
      JSON_OBJECT('source', 'gender', 'urlParamKey', 'gender')
    ),
    'sections', JSON_ARRAY(
      JSON_OBJECT(
        'id', 'personal_history',
        'titleAr', 'البيانات الشخصية والديموغرافية',
        'titleEn', 'Personal & Demographic Data',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'fullName', 'labelAr', 'الاسم الكامل', 'labelEn', 'Full Name', 'type', 'text', 'required', true, 'prefillSource', 'patientName', 'urlParamKey', 'name', 'icon', 'User'),
          JSON_OBJECT('id', 'phone', 'labelAr', 'الهاتف', 'labelEn', 'Phone Number', 'type', 'text', 'required', true, 'prefillSource', 'patientPhone', 'urlParamKey', 'phone', 'icon', 'Phone'),
          JSON_OBJECT('id', 'age', 'labelAr', 'السن', 'labelEn', 'Age', 'type', 'number', 'required', false, 'prefillSource', 'age', 'urlParamKey', 'age', 'icon', 'Calendar')
        )
      ),
      JSON_OBJECT(
        'id', 'obesity_activity',
        'titleAr', 'تاريخ زيادة الوزن والنشاط البدني',
        'titleEn', 'Weight History & Physical Activity',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'currentWeightKg', 'labelAr', 'الوزن الحالي (كجم)', 'labelEn', 'Current Weight (kg)', 'type', 'number', 'required', false, 'prefillSource', 'weightKg', 'urlParamKey', 'weight', 'icon', 'Scale'),
          JSON_OBJECT('id', 'currentHeightCm', 'labelAr', 'الطول (سم)', 'labelEn', 'Height (cm)', 'type', 'number', 'required', false, 'prefillSource', 'heightCm', 'urlParamKey', 'height', 'icon', 'Ruler')
        )
      )
    )
  ),
  updated_by = 'migration_045'
WHERE form_id = 'evu5SnvQzaus';

UPDATE assessment_forms
SET
  url_params_json = JSON_OBJECT(
    'codeKey', 'code',
    'appointmentKey', 'appointment',
    'phoneKey', 'phone',
    'nameKey', 'name'
  ),
  form_schema_json = JSON_SET(
    COALESCE(form_schema_json, JSON_OBJECT('sections', JSON_ARRAY())),
    '$.prefillBindings', JSON_ARRAY(
      JSON_OBJECT('source', 'patientEmail', 'urlParamKey', 'email'),
      JSON_OBJECT('source', 'age', 'urlParamKey', 'age'),
      JSON_OBJECT('source', 'gender', 'urlParamKey', 'gender')
    ),
    '$.sections[0].fields[0].prefillSource', 'weightKg',
    '$.sections[0].fields[0].urlParamKey', 'weight',
    '$.sections[0].fields[1].prefillSource', 'heightCm',
    '$.sections[0].fields[1].urlParamKey', 'height'
  ),
  updated_by = 'migration_045'
WHERE form_id = 'nutrishift-internal-intake';

UPDATE assessment_forms
SET
  url_params_json = JSON_OBJECT(
    'nameKey', 'entry.479246463',
    'phoneKey', 'entry.863145484',
    'codeKey', 'entry.635630037',
    'appointmentKey', 'appointment'
  ),
  form_schema_json = JSON_SET(
    COALESCE(form_schema_json, JSON_OBJECT('sections', JSON_ARRAY())),
    '$.prefillBindings', JSON_ARRAY(
      JSON_OBJECT('source', 'patientEmail', 'urlParamKey', 'entry.923817827')
    )
  ),
  updated_by = 'migration_045'
WHERE form_id = 'nutrishift-food-recall-72h';
