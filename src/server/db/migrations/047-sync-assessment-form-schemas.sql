-- Migration 047: Sync complete DB form_schema_json for evu5SnvQzaus and aevNFNY2Gcus
-- Preserves url_params_json, prefillBindings, prefillSource, and urlParamKey.

UPDATE assessment_forms
SET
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
          JSON_OBJECT('id', 'age', 'labelAr', 'السن', 'labelEn', 'Age', 'type', 'number', 'required', false, 'prefillSource', 'age', 'urlParamKey', 'age', 'icon', 'Calendar'),
          JSON_OBJECT('id', 'gender', 'labelAr', 'النوع', 'labelEn', 'Gender', 'type', 'text', 'required', false, 'prefillSource', 'gender', 'icon', 'User'),
          JSON_OBJECT('id', 'code', 'labelAr', 'كود المريض', 'labelEn', 'Patient Code', 'type', 'text', 'required', false, 'prefillSource', 'patientCode', 'icon', 'User')
        )
      ),
      JSON_OBJECT(
        'id', 'obesity_activity',
        'titleAr', 'القياسات الحيوية الأساسية',
        'titleEn', 'Baseline Anthropometry',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'currentWeightKg', 'labelAr', 'الوزن الحالي (كجم)', 'labelEn', 'Current Weight (kg)', 'type', 'number', 'required', false, 'prefillSource', 'weightKg', 'urlParamKey', 'weight', 'icon', 'Scale'),
          JSON_OBJECT('id', 'currentHeightCm', 'labelAr', 'الطول (سم)', 'labelEn', 'Height (cm)', 'type', 'number', 'required', false, 'prefillSource', 'heightCm', 'urlParamKey', 'height', 'icon', 'Ruler')
        )
      ),
      JSON_OBJECT(
        'id', 'eating_behavior',
        'titleAr', 'سلوكيات الأكل والشرب',
        'titleEn', 'Eating Behavior & Hydration',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'earlyHunger', 'labelAr', 'الشعور بالجوع مبكراً', 'labelEn', 'Early Hunger', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'emotionalEating', 'labelAr', 'الأكل العاطفي / التوتر', 'labelEn', 'Emotional Eating', 'type', 'text', 'required', false, 'icon', 'Brain'),
          JSON_OBJECT('id', 'mealsPerDay', 'labelAr', 'عدد الوجبات اليومية', 'labelEn', 'Daily Meals', 'type', 'number', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'waterLitersPerDay', 'labelAr', 'شرب الماء (لتر/يوم)', 'labelEn', 'Daily Water (Liters)', 'type', 'number', 'required', false, 'icon', 'Droplets'),
          JSON_OBJECT('id', 'fastFoodFrequency', 'labelAr', 'الوجبات السريعة', 'labelEn', 'Fast Food Frequency', 'type', 'text', 'required', false, 'icon', 'Flame'),
          JSON_OBJECT('id', 'sodaFrequency', 'labelAr', 'المشروبات الغازية', 'labelEn', 'Soda Frequency', 'type', 'text', 'required', false, 'icon', 'Coffee'),
          JSON_OBJECT('id', 'caffeineCupsPerDay', 'labelAr', 'أكواب الكافيين يومياً', 'labelEn', 'Caffeine Cups / Day', 'type', 'number', 'required', false, 'icon', 'Coffee'),
          JSON_OBJECT('id', 'sweetsOrSavory', 'labelAr', 'تفضيل الحلويات أم الحوادق', 'labelEn', 'Sweets or Savory Preference', 'type', 'text', 'required', false, 'icon', 'Cookie')
        )
      ),
      JSON_OBJECT(
        'id', 'food_preferences',
        'titleAr', 'تفضيلات الوجبات والبدائل',
        'titleEn', 'Meal & Food Preferences',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'breadlessMealsFeasible', 'labelAr', 'وجبات مناسبة بدون عيش/أرز', 'labelEn', 'Feasible Breadless Meals', 'type', 'textarea', 'required', false, 'icon', 'Salad'),
          JSON_OBJECT('id', 'breadlessMealRoutine', 'labelAr', 'الوجبة المناسبة بدون نشويات', 'labelEn', 'Preferred Breadless Meal Slot', 'type', 'text', 'required', false, 'icon', 'Utensils')
        )
      ),
      JSON_OBJECT(
        'id', 'weight_history',
        'titleAr', 'تاريخ الوزن والأنظمة السابقة',
        'titleEn', 'Weight & Previous Diet History',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'childhoodWeightTrend', 'labelAr', 'الوزن في الطفولة', 'labelEn', 'Childhood Weight Trend', 'type', 'text', 'required', false, 'icon', 'TrendingUp'),
          JSON_OBJECT('id', 'lastYearWeightKg', 'labelAr', 'الوزن العام الماضي (كجم)', 'labelEn', 'Last Year Weight (kg)', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'highestWeightKg', 'labelAr', 'أعلى وزن سابق (كجم)', 'labelEn', 'Highest Weight (kg)', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'lowestWeightKg', 'labelAr', 'أقل وزن سابق (كجم)', 'labelEn', 'Lowest Weight (kg)', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'previousDietEngaged', 'labelAr', 'الالتزام بدايت سابق', 'labelEn', 'Previous Diet History', 'type', 'text', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'previousDietAttemptsCount', 'labelAr', 'عدد محاولات الدايت السابقة', 'labelEn', 'Previous Diet Attempts', 'type', 'number', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'previousDietDuration', 'labelAr', 'مدة الدايت السابق', 'labelEn', 'Previous Diet Duration', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'previousDietWeightLostKg', 'labelAr', 'الوزن المفقود سابقاً (كجم)', 'labelEn', 'Previous Weight Lost (kg)', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'previousDietMethod', 'labelAr', 'طريقة الدايت السابق', 'labelEn', 'Previous Diet Method', 'type', 'text', 'required', false, 'icon', 'Activity')
        )
      ),
      JSON_OBJECT(
        'id', 'lifestyle_activity',
        'titleAr', 'النشاط البدني ونمط الحياة',
        'titleEn', 'Lifestyle & Physical Activity',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'exercisesRegularly', 'labelAr', 'ممارسة الرياضة بانتظام', 'labelEn', 'Exercises Regularly', 'type', 'text', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'exerciseFrequencyPerWeek', 'labelAr', 'مرات التمرين أسبوعياً', 'labelEn', 'Exercise Sessions / Week', 'type', 'number', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'dailyActivityLevel', 'labelAr', 'مستوى النشاط البدني اليومي', 'labelEn', 'Daily Activity Level', 'type', 'text', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'workNature', 'labelAr', 'طبيعة العمل والحركة', 'labelEn', 'Work Nature', 'type', 'text', 'required', false, 'icon', 'Building2'),
          JSON_OBJECT('id', 'sleepQualityIssues', 'labelAr', 'مشاكل جودة النوم', 'labelEn', 'Sleep Quality Issues', 'type', 'text', 'required', false, 'icon', 'Moon'),
          JSON_OBJECT('id', 'severeStressOrDepression', 'labelAr', 'توتر أو ضغط نفسي شديد', 'labelEn', 'Severe Stress or Depression', 'type', 'text', 'required', false, 'icon', 'Brain'),
          JSON_OBJECT('id', 'smokingStatus', 'labelAr', 'التدخين', 'labelEn', 'Smoking Status', 'type', 'text', 'required', false, 'icon', 'Cigarette')
        )
      ),
      JSON_OBJECT(
        'id', 'medical_history',
        'titleAr', 'التاريخ الصحي والإكلينيكي',
        'titleEn', 'Medical & Clinical History',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'chronicDiseases', 'labelAr', 'الأمراض المزمنة', 'labelEn', 'Chronic Diseases', 'type', 'textarea', 'required', false, 'icon', 'HeartPulse'),
          JSON_OBJECT('id', 'otherChronicDiseases', 'labelAr', 'أمراض مزمنة أخرى', 'labelEn', 'Other Chronic Diseases', 'type', 'textarea', 'required', false, 'icon', 'HeartPulse'),
          JSON_OBJECT('id', 'takingMedications', 'labelAr', 'تناول أدوية منتظمة', 'labelEn', 'Taking Medications', 'type', 'text', 'required', false, 'icon', 'Pill'),
          JSON_OBJECT('id', 'medicationsList', 'labelAr', 'قائمة الأدوية', 'labelEn', 'Medications List', 'type', 'textarea', 'required', false, 'icon', 'Pill'),
          JSON_OBJECT('id', 'takingHerbs', 'labelAr', 'تناول أعشاب أو مكملات', 'labelEn', 'Taking Herbs / Supplements', 'type', 'text', 'required', false, 'icon', 'Pill'),
          JSON_OBJECT('id', 'allergiesSummary', 'labelAr', 'الحساسية المعروفة', 'labelEn', 'Known Allergies', 'type', 'textarea', 'required', false, 'icon', 'ShieldAlert'),
          JSON_OBJECT('id', 'hasPastSurgeries', 'labelAr', 'عمليات جراحية سابقة', 'labelEn', 'Past Surgeries', 'type', 'text', 'required', false, 'icon', 'Scissors'),
          JSON_OBJECT('id', 'surgeryDetails', 'labelAr', 'تفاصيل العمليات الجراحية', 'labelEn', 'Surgery Details', 'type', 'textarea', 'required', false, 'icon', 'Scissors')
        )
      ),
      JSON_OBJECT(
        'id', 'family_history',
        'titleAr', 'التاريخ الوراثي والعائلي',
        'titleEn', 'Family & Genetic History',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'familyHasChronicDiseases', 'labelAr', 'أمراض مزمنة بالعائلة', 'labelEn', 'Family Chronic Diseases', 'type', 'text', 'required', false, 'icon', 'HeartPulse'),
          JSON_OBJECT('id', 'familyWeightTrend', 'labelAr', 'نمط الوزن العائلي', 'labelEn', 'Family Weight Trend', 'type', 'text', 'required', false, 'icon', 'Users'),
          JSON_OBJECT('id', 'familyAverageWeightKg', 'labelAr', 'متوسط الوزن بالعائلة', 'labelEn', 'Family Average Weight', 'type', 'text', 'required', false, 'icon', 'Users')
        )
      )
    )
  ),
  updated_by = 'migration_047'
WHERE form_id = 'evu5SnvQzaus';

UPDATE assessment_forms
SET
  form_schema_json = JSON_OBJECT(
    'schemaVersion', 'symptoms_complaint_v1',
    'maxComplaints', 3,
    'sections', JSON_ARRAY(
      JSON_OBJECT(
        'id', 'chief_complaints',
        'titleAr', 'الأعراض والشكاوى الإكلينيكية الرئيسية',
        'titleEn', 'Chief Complaints & Clinical Symptoms',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'symptom1', 'labelAr', 'الشكوى الأولى', 'labelEn', 'Primary Complaint', 'type', 'text', 'required', true, 'icon', 'AlertCircle'),
          JSON_OBJECT('id', 'severity1', 'labelAr', 'شدة الشكوى الأولى', 'labelEn', 'Primary Severity', 'type', 'scale', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'duration1', 'labelAr', 'المدة', 'labelEn', 'Duration', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'symptom2', 'labelAr', 'الشكوى الثانية', 'labelEn', 'Secondary Complaint', 'type', 'text', 'required', false, 'icon', 'AlertCircle'),
          JSON_OBJECT('id', 'severity2', 'labelAr', 'شدة الشكوى الثانية', 'labelEn', 'Secondary Severity', 'type', 'scale', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'duration2', 'labelAr', 'المدة', 'labelEn', 'Duration', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'symptom3', 'labelAr', 'الشكوى الثالثة', 'labelEn', 'Tertiary Complaint', 'type', 'text', 'required', false, 'icon', 'AlertCircle'),
          JSON_OBJECT('id', 'severity3', 'labelAr', 'شدة الشكوى الثالثة', 'labelEn', 'Tertiary Severity', 'type', 'scale', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'duration3', 'labelAr', 'المدة', 'labelEn', 'Duration', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'patientGeneralRemarks', 'labelAr', 'ملاحظات إضافية', 'labelEn', 'General Remarks', 'type', 'textarea', 'required', false, 'icon', 'FileText')
        )
      )
    )
  ),
  updated_by = 'migration_047'
WHERE form_id = 'aevNFNY2Gcus';
