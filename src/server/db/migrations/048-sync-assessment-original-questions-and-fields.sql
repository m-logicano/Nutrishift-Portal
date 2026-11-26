-- Migration 048: Add conditional Fillout fields (fastFoodFrequencyPerWeek, diseaseNature)
-- and originalQuestionAr metadata to evu5SnvQzaus form_schema_json.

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
          JSON_OBJECT('id', 'fullName', 'labelAr', 'الاسم الكامل', 'labelEn', 'Full Name', 'originalQuestionAr', 'الاسم ثلاثي', 'type', 'text', 'required', true, 'prefillSource', 'patientName', 'urlParamKey', 'name', 'icon', 'User'),
          JSON_OBJECT('id', 'phone', 'labelAr', 'الهاتف', 'labelEn', 'Phone Number', 'originalQuestionAr', 'رقم الهاتف', 'type', 'text', 'required', true, 'prefillSource', 'patientPhone', 'urlParamKey', 'phone', 'icon', 'Phone'),
          JSON_OBJECT('id', 'age', 'labelAr', 'السن', 'labelEn', 'Age', 'originalQuestionAr', 'السن', 'type', 'number', 'required', false, 'prefillSource', 'age', 'urlParamKey', 'age', 'icon', 'Calendar'),
          JSON_OBJECT('id', 'gender', 'labelAr', 'النوع', 'labelEn', 'Gender', 'originalQuestionAr', 'النوع / الجنس', 'type', 'text', 'required', false, 'prefillSource', 'gender', 'icon', 'User'),
          JSON_OBJECT('id', 'code', 'labelAr', 'كود المريض', 'labelEn', 'Patient Code', 'originalQuestionAr', 'كود المريض', 'type', 'text', 'required', false, 'prefillSource', 'patientCode', 'icon', 'User')
        )
      ),
      JSON_OBJECT(
        'id', 'obesity_activity',
        'titleAr', 'القياسات الحيوية الأساسية',
        'titleEn', 'Baseline Anthropometry',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'currentWeightKg', 'labelAr', 'الوزن الحالي (كجم)', 'labelEn', 'Current Weight (kg)', 'originalQuestionAr', 'وزنك الحالي بالكيلوغرام', 'type', 'number', 'required', false, 'prefillSource', 'weightKg', 'urlParamKey', 'weight', 'icon', 'Scale'),
          JSON_OBJECT('id', 'currentHeightCm', 'labelAr', 'الطول (سم)', 'labelEn', 'Height (cm)', 'originalQuestionAr', 'طولك بالسنتيمتر', 'type', 'number', 'required', false, 'prefillSource', 'heightCm', 'urlParamKey', 'height', 'icon', 'Ruler')
        )
      ),
      JSON_OBJECT(
        'id', 'eating_behavior',
        'titleAr', 'سلوكيات الأكل والشرب',
        'titleEn', 'Eating Behavior & Hydration',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'earlyHunger', 'labelAr', 'الشعور بالجوع مبكراً', 'labelEn', 'Early Hunger', 'originalQuestionAr', 'هل بتجوع بعد الوجبة بساعتين؟', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'emotionalEating', 'labelAr', 'الأكل العاطفي / التوتر', 'labelEn', 'Emotional Eating', 'originalQuestionAr', 'هل حالتك النفسية بتاثر على الاكل ؟', 'type', 'text', 'required', false, 'icon', 'Brain'),
          JSON_OBJECT('id', 'mealsPerDay', 'labelAr', 'عدد الوجبات اليومية', 'labelEn', 'Daily Meals', 'originalQuestionAr', 'عدد وجباتك في اليوم', 'type', 'number', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'waterLitersPerDay', 'labelAr', 'شرب الماء (لتر/يوم)', 'labelEn', 'Daily Water (Liters)', 'originalQuestionAr', 'كمية شرب المياه يومياً', 'type', 'number', 'required', false, 'icon', 'Droplets'),
          JSON_OBJECT('id', 'fastFoodFrequency', 'labelAr', 'الوجبات السريعة', 'labelEn', 'Fast Food Frequency', 'originalQuestionAr', 'معدل تناول الوجبات السريعة', 'type', 'text', 'required', false, 'icon', 'Flame'),
          JSON_OBJECT('id', 'fastFoodFrequencyPerWeek', 'labelAr', 'مرات الوجبات السريعة أسبوعياً', 'labelEn', 'Fast Food Frequency / Week', 'originalQuestionAr', 'كم مرة أسبوعيًا؟', 'type', 'number', 'required', false, 'icon', 'Flame'),
          JSON_OBJECT('id', 'sodaFrequency', 'labelAr', 'المشروبات الغازية', 'labelEn', 'Soda Frequency', 'originalQuestionAr', 'تناول المشروبات الغازية', 'type', 'text', 'required', false, 'icon', 'Coffee'),
          JSON_OBJECT('id', 'caffeineCupsPerDay', 'labelAr', 'أكواب الكافيين يومياً', 'labelEn', 'Caffeine Cups / Day', 'originalQuestionAr', 'الكافيين والقهوة', 'type', 'number', 'required', false, 'icon', 'Coffee'),
          JSON_OBJECT('id', 'sweetsOrSavory', 'labelAr', 'تفضيل الحلويات أم الحوادق', 'labelEn', 'Sweets or Savory Preference', 'originalQuestionAr', 'الميل للسكريات أو الموالح', 'type', 'text', 'required', false, 'icon', 'Cookie')
        )
      ),
      JSON_OBJECT(
        'id', 'food_preferences',
        'titleAr', 'تفضيلات الوجبات والبدائل',
        'titleEn', 'Meal & Food Preferences',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'breadlessMealsFeasible', 'labelAr', 'وجبات مناسبة بدون عيش/أرز', 'labelEn', 'Feasible Breadless Meals', 'originalQuestionAr', 'وجبات بدون عيش', 'type', 'textarea', 'required', false, 'icon', 'Salad'),
          JSON_OBJECT('id', 'breadlessMealRoutine', 'labelAr', 'الوجبة المناسبة بدون نشويات', 'labelEn', 'Preferred Breadless Meal Slot', 'originalQuestionAr', 'روتين وجبات بدون عيش', 'type', 'text', 'required', false, 'icon', 'Utensils')
        )
      ),
      JSON_OBJECT(
        'id', 'weight_history',
        'titleAr', 'تاريخ الوزن والأنظمة السابقة',
        'titleEn', 'Weight & Previous Diet History',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'childhoodWeightTrend', 'labelAr', 'الوزن في الطفولة', 'labelEn', 'Childhood Weight Trend', 'originalQuestionAr', 'طبيعة الجسم في الطفولة', 'type', 'text', 'required', false, 'icon', 'TrendingUp'),
          JSON_OBJECT('id', 'lastYearWeightKg', 'labelAr', 'الوزن العام الماضي (كجم)', 'labelEn', 'Last Year Weight (kg)', 'originalQuestionAr', 'الوزن خلال العام الماضي', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'highestWeightKg', 'labelAr', 'أعلى وزن سابق (كجم)', 'labelEn', 'Highest Weight (kg)', 'originalQuestionAr', 'أعلى وزن وصلت له', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'lowestWeightKg', 'labelAr', 'أقل وزن سابق (كجم)', 'labelEn', 'Lowest Weight (kg)', 'originalQuestionAr', 'أقل وزن وصلت له', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'previousDietEngaged', 'labelAr', 'الالتزام بدايت سابق', 'labelEn', 'Previous Diet History', 'originalQuestionAr', 'هل عملت دايت قبل كدة؟', 'type', 'text', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'previousDietAttemptsCount', 'labelAr', 'عدد محاولات الدايت السابقة', 'labelEn', 'Previous Diet Attempts', 'originalQuestionAr', 'عدد مرات الدايت السابقة', 'type', 'number', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'previousDietDuration', 'labelAr', 'مدة الدايت السابق', 'labelEn', 'Previous Diet Duration', 'originalQuestionAr', 'مدة الالتزام بالدايت', 'type', 'text', 'required', false, 'icon', 'Clock'),
          JSON_OBJECT('id', 'previousDietWeightLostKg', 'labelAr', 'الوزن المفقود سابقاً (كجم)', 'labelEn', 'Previous Weight Lost (kg)', 'originalQuestionAr', 'أكبر وزن نزلته', 'type', 'number', 'required', false, 'icon', 'Scale'),
          JSON_OBJECT('id', 'previousDietMethod', 'labelAr', 'طريقة الدايت السابق', 'labelEn', 'Previous Diet Method', 'originalQuestionAr', 'طريقة الدايت الناجحة', 'type', 'text', 'required', false, 'icon', 'Activity')
        )
      ),
      JSON_OBJECT(
        'id', 'lifestyle_activity',
        'titleAr', 'النشاط البدني ونمط الحياة',
        'titleEn', 'Lifestyle & Physical Activity',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'exercisesRegularly', 'labelAr', 'ممارسة الرياضة بانتظام', 'labelEn', 'Exercises Regularly', 'originalQuestionAr', 'هل تمارس رياضة؟', 'type', 'text', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'exerciseFrequencyPerWeek', 'labelAr', 'مرات التمرين أسبوعياً', 'labelEn', 'Exercise Sessions / Week', 'originalQuestionAr', 'مرات التمرين في الأسبوع', 'type', 'number', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'dailyActivityLevel', 'labelAr', 'مستوى النشاط البدني اليومي', 'labelEn', 'Daily Activity Level', 'originalQuestionAr', 'طبيعة الحركة اليومية', 'type', 'text', 'required', false, 'icon', 'Activity'),
          JSON_OBJECT('id', 'workNature', 'labelAr', 'طبيعة العمل والحركة', 'labelEn', 'Work Nature', 'originalQuestionAr', 'طبيعة العمل', 'type', 'text', 'required', false, 'icon', 'Building2'),
          JSON_OBJECT('id', 'sleepQualityIssues', 'labelAr', 'مشاكل جودة النوم', 'labelEn', 'Sleep Quality Issues', 'originalQuestionAr', 'مشاكل النوم', 'type', 'text', 'required', false, 'icon', 'Moon'),
          JSON_OBJECT('id', 'severeStressOrDepression', 'labelAr', 'توتر أو ضغط نفسي شديد', 'labelEn', 'Severe Stress or Depression', 'originalQuestionAr', 'التوتر أو القلق', 'type', 'text', 'required', false, 'icon', 'Brain'),
          JSON_OBJECT('id', 'smokingStatus', 'labelAr', 'التدخين', 'labelEn', 'Smoking Status', 'originalQuestionAr', 'التدخين', 'type', 'text', 'required', false, 'icon', 'Cigarette')
        )
      ),
      JSON_OBJECT(
        'id', 'medical_history',
        'titleAr', 'التاريخ الصحي والإكلينيكي',
        'titleEn', 'Medical & Clinical History',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'chronicDiseases', 'labelAr', 'الأمراض المزمنة', 'labelEn', 'Chronic Diseases', 'originalQuestionAr', 'الأمراض المزمنة', 'type', 'textarea', 'required', false, 'icon', 'HeartPulse'),
          JSON_OBJECT('id', 'otherChronicDiseases', 'labelAr', 'أمراض مزمنة أخرى', 'labelEn', 'Other Chronic Diseases', 'originalQuestionAr', 'أمراض مزمنة أخرى', 'type', 'textarea', 'required', false, 'icon', 'HeartPulse'),
          JSON_OBJECT('id', 'takingMedications', 'labelAr', 'تناول أدوية منتظمة', 'labelEn', 'Taking Medications', 'originalQuestionAr', 'هل تتناول أدوية بانتظام؟', 'type', 'text', 'required', false, 'icon', 'Pill'),
          JSON_OBJECT('id', 'medicationsList', 'labelAr', 'قائمة الأدوية', 'labelEn', 'Medications List', 'originalQuestionAr', 'قائمة الأدوية', 'type', 'textarea', 'required', false, 'icon', 'Pill'),
          JSON_OBJECT('id', 'takingHerbs', 'labelAr', 'تناول أعشاب أو مكملات', 'labelEn', 'Taking Herbs / Supplements', 'originalQuestionAr', 'أعشاب أو مكملات', 'type', 'text', 'required', false, 'icon', 'Pill'),
          JSON_OBJECT('id', 'allergiesSummary', 'labelAr', 'الحساسية المعروفة', 'labelEn', 'Known Allergies', 'originalQuestionAr', 'حساسية أدوية أو طعام', 'type', 'textarea', 'required', false, 'icon', 'ShieldAlert'),
          JSON_OBJECT('id', 'hasPastSurgeries', 'labelAr', 'عمليات جراحية سابقة', 'labelEn', 'Past Surgeries', 'originalQuestionAr', 'عمليات سابقة', 'type', 'text', 'required', false, 'icon', 'Scissors'),
          JSON_OBJECT('id', 'surgeryDetails', 'labelAr', 'تفاصيل العمليات الجراحية', 'labelEn', 'Surgery Details', 'originalQuestionAr', 'تفاصيل العمليات', 'type', 'textarea', 'required', false, 'icon', 'Scissors')
        )
      ),
      JSON_OBJECT(
        'id', 'family_history',
        'titleAr', 'التاريخ الوراثي والعائلي',
        'titleEn', 'Family & Genetic History',
        'fields', JSON_ARRAY(
          JSON_OBJECT('id', 'familyHasChronicDiseases', 'labelAr', 'أمراض مزمنة بالعائلة', 'labelEn', 'Family Chronic Diseases', 'originalQuestionAr', 'أمراض مزمنة في العائلة', 'type', 'text', 'required', false, 'icon', 'HeartPulse'),
          JSON_OBJECT('id', 'diseaseNature', 'labelAr', 'تفاصيل الأمراض العائلية', 'labelEn', 'Family Disease Details', 'originalQuestionAr', 'طبيعة الامراض', 'type', 'textarea', 'required', false, 'icon', 'Dna'),
          JSON_OBJECT('id', 'familyWeightTrend', 'labelAr', 'نمط الوزن العائلي', 'labelEn', 'Family Weight Trend', 'originalQuestionAr', 'طبيعة أوزان أفراد الأسرة', 'type', 'text', 'required', false, 'icon', 'Users'),
          JSON_OBJECT('id', 'familyAverageWeightKg', 'labelAr', 'متوسط الوزن بالعائلة', 'labelEn', 'Family Average Weight', 'originalQuestionAr', 'متوسط وزن الأسرة', 'type', 'text', 'required', false, 'icon', 'Users')
        )
      )
    )
  ),
  updated_by = 'migration_048'
WHERE form_id = 'evu5SnvQzaus';
