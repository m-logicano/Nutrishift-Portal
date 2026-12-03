export type SectionFieldDestination =
  | 'personalHistory'
  | 'familyHistory'
  | 'medicalHistory'
  | 'foodPreferences'
  | 'dietaryHabits'
  | 'obesityActivity'
  | 'eatingBehavior'
  | 'lifestyleActivity'
  | 'weightHistory';

export interface WidgetMappingRule {
  widgetId: string;
  fieldKey: string;
  section: SectionFieldDestination;
  targetKey: string;
  transform?: 'string' | 'number' | 'boolean' | 'string_array' | 'date';
}

export interface VitalExtractionRule {
  vital: 'heightCm' | 'weightKg' | 'age' | 'gender';
  widgetIds: string[];
  nameKeywords: string[];
  min?: number;
  max?: number;
}

export interface ClinicalFlagRule {
  flag:
    | 'hasChronicDiseases'
    | 'hasMedications'
    | 'hasAllergies'
    | 'isPregnantOrLactating';
  widgetIds: string[];
  triggerValues: string[];
  notesWidgetId?: string;
}

export interface FormConfigDefinition {
  formId: string;
  formName: string;
  platform: 'fillout' | 'tally' | 'internal';
  erpnextTemplateName?: string;
  urlParams: {
    codeKey: string;
    appointmentKey: string;
    phoneKey: string;
    nameKey: string;
  };
  identityFields?: {
    codeWidgetId: string;
    phoneWidgetId: string;
    nameWidgetId: string;
  };
  clinicalBioFields?: {
    ageWidgetId: string;
    genderWidgetId: string;
  };
  omittedWidgetIds?: string[];
  mappings: WidgetMappingRule[];
  vitals: VitalExtractionRule[];
  clinicalFlags: ClinicalFlagRule[];
}

export const evu5SnvQzausConfig: FormConfigDefinition = {
  formId: 'evu5SnvQzaus',
  formName: 'Primary Nutritional Assessment',
  platform: 'fillout',
  erpnextTemplateName: 'Nutrition Assessment Template',
  urlParams: {
    codeKey: 'code',
    appointmentKey: 'appointment',
    phoneKey: 'phone',
    nameKey: 'name',
  },
  identityFields: {
    codeWidgetId: 'cak1eFkvnM6bHomhVbxaUF',
    phoneWidgetId: 'uLGaRgaWL9N6MuwWLSoddE',
    nameWidgetId: 'epUeujBqgnAPFFc3mQGyJk',
  },
  clinicalBioFields: {
    ageWidgetId: 'qg1B5gzqfYsoYd3uQFMup1',
    genderWidgetId: 'q_gender',
  },
  omittedWidgetIds: [
    '6ESX',                   // Email (managed via Customer record)
    'tzChBdkQAHvvBbxzYmKqaZ', // Alternate Email
    'gfBh4XYtzVMFsUW9DcQ5JP', // Fill Date (webhook metadata provides submittedAt)
    'etsVFzqZTmWAfkzqxL2giY', // Marital Status
    'tPBiEcpE4XQ4vX2XMziCmL', // Job text
  ],
  vitals: [
    {
      vital: 'weightKg',
      widgetIds: ['juFLKPhHPwitQcn4PWtEFm'],
      nameKeywords: ['وزنك الحالي', 'الوزن', 'weight'],
      min: 20,
      max: 350,
    },
    {
      vital: 'heightCm',
      widgetIds: ['kv37'],
      nameKeywords: ['طولك', 'الطول', 'height'],
      min: 50,
      max: 250,
    },
    {
      vital: 'age',
      widgetIds: ['qg1B5gzqfYsoYd3uQFMup1'],
      nameKeywords: ['السن', 'العمر', 'age'],
      min: 1,
      max: 120,
    },
    {
      vital: 'gender',
      widgetIds: ['q_gender'],
      nameKeywords: ['الجنس', 'النوع', 'gender'],
    },
  ],
  clinicalFlags: [
    {
      flag: 'hasChronicDiseases',
      widgetIds: ['2CgWh8WAvuZ3BFjkSci4JT', '7E1vWDwXE24SrGktsChqrs'],
      triggerValues: ['نعم', 'yes', 'true', 'مصاب', 'الأنيميا وأمراض الدم', 'أمراض كلى', 'سكر', 'ضغط'],
      notesWidgetId: '7E1vWDwXE24SrGktsChqrs',
    },
    {
      flag: 'hasMedications',
      widgetIds: ['q_meds', 'cCaFSQEphjXGQyd25wHcek'],
      triggerValues: ['نعم', 'yes', 'true'],
      notesWidgetId: 'cCaFSQEphjXGQyd25wHcek',
    },
    {
      flag: 'hasAllergies',
      widgetIds: ['q_allergy', 'xh4SLhPt7gTa3T4FZL3STc'],
      triggerValues: ['نعم', 'yes', 'true'],
      notesWidgetId: 'xh4SLhPt7gTa3T4FZL3STc',
    },
    {
      flag: 'isPregnantOrLactating',
      widgetIds: ['pregnancy_lactation_check'],
      triggerValues: ['حامل', 'مرضعة', 'pregnant', 'lactating'],
    },
  ],
  mappings: [
    // --- Identification & Bio ---
    {
      widgetId: 'cak1eFkvnM6bHomhVbxaUF',
      fieldKey: 'code',
      section: 'personalHistory',
      targetKey: 'code',
      transform: 'string',
    },
    {
      widgetId: 'epUeujBqgnAPFFc3mQGyJk',
      fieldKey: 'fullName',
      section: 'personalHistory',
      targetKey: 'fullName',
      transform: 'string',
    },
    {
      widgetId: 'uLGaRgaWL9N6MuwWLSoddE',
      fieldKey: 'phone',
      section: 'personalHistory',
      targetKey: 'phone',
      transform: 'string',
    },
    {
      widgetId: 'qg1B5gzqfYsoYd3uQFMup1',
      fieldKey: 'age',
      section: 'personalHistory',
      targetKey: 'age',
      transform: 'number',
    },
    {
      widgetId: 'q_gender',
      fieldKey: 'gender',
      section: 'personalHistory',
      targetKey: 'gender',
      transform: 'string',
    },

    // --- Section: Eating Behavior (custom_eating_behavior_json) ---
    {
      widgetId: 'uh8AJE4VTHXBFfKkCVbCMF',
      fieldKey: 'earlyHunger',
      section: 'eatingBehavior',
      targetKey: 'earlyHunger',
      transform: 'string',
    },
    {
      widgetId: 'tu9uNWgYcB4wgbBRUuRj6a',
      fieldKey: 'emotionalEating',
      section: 'eatingBehavior',
      targetKey: 'emotionalEating',
      transform: 'string',
    },
    {
      widgetId: 'sdutBAoADeQyCc8G8t9h52',
      fieldKey: 'emotionalEatingCheckboxes',
      section: 'eatingBehavior',
      targetKey: 'emotionalEating',
      transform: 'string_array',
    },
    {
      widgetId: 'mrG6iyyQhNE3AtEKHrUyqA',
      fieldKey: 'mealsPerDay',
      section: 'eatingBehavior',
      targetKey: 'mealsPerDay',
      transform: 'number',
    },
    {
      widgetId: 'q1wXJpbvZ7N1BrmtL5QRfZ',
      fieldKey: 'waterLitersPerDay',
      section: 'eatingBehavior',
      targetKey: 'waterLitersPerDay',
      transform: 'number',
    },
    {
      widgetId: 'q_fast_food',
      fieldKey: 'fastFoodFrequency',
      section: 'eatingBehavior',
      targetKey: 'fastFoodFrequency',
      transform: 'string',
    },
    {
      widgetId: 'ipzyETtz1PQ2272DiPrEHs',
      fieldKey: 'fastFoodFrequencyPerWeek',
      section: 'eatingBehavior',
      targetKey: 'fastFoodFrequencyPerWeek',
      transform: 'number',
    },
    {
      widgetId: 'q_soda',
      fieldKey: 'sodaFrequency',
      section: 'eatingBehavior',
      targetKey: 'sodaFrequency',
      transform: 'string',
    },
    {
      widgetId: 'hiDLFDRTKBBHfJANQfMgJ6',
      fieldKey: 'caffeineCupsPerDay',
      section: 'eatingBehavior',
      targetKey: 'caffeineCupsPerDay',
      transform: 'number',
    },
    {
      widgetId: 'woHVFpKp6na7H5Ft1U24HB',
      fieldKey: 'sweetsOrSavory',
      section: 'eatingBehavior',
      targetKey: 'sweetsOrSavory',
      transform: 'string',
    },
    {
      widgetId: 'dc92ungwnn4JrqhCcx9SoR',
      fieldKey: 'sweetsFrequency',
      section: 'eatingBehavior',
      targetKey: 'sweetsFrequency',
      transform: 'string',
    },

    // --- Section: Dietary Preferences & Habits ---
    {
      widgetId: '4oY5',
      fieldKey: 'breadlessMealsFeasible',
      section: 'foodPreferences',
      targetKey: 'breadlessMealsFeasible',
      transform: 'string_array',
    },
    {
      widgetId: 'pV6X',
      fieldKey: 'breadlessMealRoutine',
      section: 'foodPreferences',
      targetKey: 'breadlessMealRoutine',
      transform: 'string_array',
    },

    // --- Section: Weight & Diet History (custom_weight_history_json) ---
    {
      widgetId: '5T9rJMJeidN65Sav5Lj81P',
      fieldKey: 'childhoodWeightTrend',
      section: 'weightHistory',
      targetKey: 'childhoodWeightTrend',
      transform: 'string',
    },
    {
      widgetId: 'hQJ8iw1RzPtFvBzDM5S6FX',
      fieldKey: 'lastYearWeightKg',
      section: 'weightHistory',
      targetKey: 'lastYearWeightKg',
      transform: 'number',
    },
    {
      widgetId: 'he9GXdDsBpH2FuPcmjyw8U',
      fieldKey: 'highestWeightKg',
      section: 'weightHistory',
      targetKey: 'highestWeightKg',
      transform: 'number',
    },
    {
      widgetId: 'rhEdscyez2Zm5KVsPuLovq',
      fieldKey: 'lowestWeightKg',
      section: 'weightHistory',
      targetKey: 'lowestWeightKg',
      transform: 'number',
    },
    {
      widgetId: 'q_prev_diet',
      fieldKey: 'previousDietEngaged',
      section: 'weightHistory',
      targetKey: 'previousDietEngaged',
      transform: 'string',
    },
    {
      widgetId: 'uB31DpoMeRpP7UshLGgjU4',
      fieldKey: 'previousDietAttemptsCount',
      section: 'weightHistory',
      targetKey: 'previousDietAttemptsCount',
      transform: 'number',
    },
    {
      widgetId: 'g33bopGFG5fRQGoBQqEbq2',
      fieldKey: 'previousDietDuration',
      section: 'weightHistory',
      targetKey: 'previousDietDuration',
      transform: 'string',
    },
    {
      widgetId: 'pfMqkh9B8pogtp4wXFSzam',
      fieldKey: 'previousDietWeightLostKg',
      section: 'weightHistory',
      targetKey: 'previousDietWeightLostKg',
      transform: 'number',
    },
    {
      widgetId: 'q_diet_method',
      fieldKey: 'previousDietMethod',
      section: 'weightHistory',
      targetKey: 'previousDietMethod',
      transform: 'string',
    },

    // --- Section: Lifestyle & Physical Activity (custom_lifestyle_activity_json) ---
    {
      widgetId: 'q_physical_activity',
      fieldKey: 'exercisesRegularly',
      section: 'lifestyleActivity',
      targetKey: 'exercisesRegularly',
      transform: 'string',
    },
    {
      widgetId: '4ARWgkJEBqQwwDUyJiWqjD',
      fieldKey: 'exerciseFrequencyPerWeek',
      section: 'lifestyleActivity',
      targetKey: 'exerciseFrequencyPerWeek',
      transform: 'number',
    },
    {
      widgetId: 'ctLx66JmLUQcJ1aF94ZMdA',
      fieldKey: 'dailyActivityLevel',
      section: 'lifestyleActivity',
      targetKey: 'dailyActivityLevel',
      transform: 'string',
    },
    {
      widgetId: 'gw2rqqNFzfDnzPk8S2hn3F',
      fieldKey: 'workNature',
      section: 'lifestyleActivity',
      targetKey: 'workNature',
      transform: 'string',
    },
    {
      widgetId: '7rYQdAUKQuA9PayGeyKJHy',
      fieldKey: 'sleepQualityIssues',
      section: 'lifestyleActivity',
      targetKey: 'sleepQualityIssues',
      transform: 'string',
    },
    {
      widgetId: 'iAttoSgFNRnXbGbMbH2GDg',
      fieldKey: 'severeStressOrDepression',
      section: 'lifestyleActivity',
      targetKey: 'severeStressOrDepression',
      transform: 'string',
    },
    {
      widgetId: 'q_smoking',
      fieldKey: 'smokingStatus',
      section: 'lifestyleActivity',
      targetKey: 'smokingStatus',
      transform: 'string',
    },

    // --- Section: Medical & Surgical History (EHR Standard Fields) ---
    {
      widgetId: '2CgWh8WAvuZ3BFjkSci4JT',
      fieldKey: 'chronicDiseases',
      section: 'medicalHistory',
      targetKey: 'chronicDiseases',
      transform: 'string_array',
    },
    {
      widgetId: '7E1vWDwXE24SrGktsChqrs',
      fieldKey: 'otherChronicDiseases',
      section: 'medicalHistory',
      targetKey: 'otherChronicDiseases',
      transform: 'string',
    },
    {
      widgetId: 'q_meds',
      fieldKey: 'takingMedications',
      section: 'medicalHistory',
      targetKey: 'takingMedications',
      transform: 'string',
    },
    {
      widgetId: 'cCaFSQEphjXGQyd25wHcek',
      fieldKey: 'medicationsList',
      section: 'medicalHistory',
      targetKey: 'medicationsList',
      transform: 'string',
    },
    {
      widgetId: 'q_herbs',
      fieldKey: 'takingHerbs',
      section: 'medicalHistory',
      targetKey: 'takingHerbs',
      transform: 'string',
    },
    {
      widgetId: 'q_allergy',
      fieldKey: 'allergiesSummary',
      section: 'medicalHistory',
      targetKey: 'allergiesSummary',
      transform: 'string',
    },
    {
      widgetId: 'xh4SLhPt7gTa3T4FZL3STc',
      fieldKey: 'allergiesDetails',
      section: 'medicalHistory',
      targetKey: 'allergiesDetails',
      transform: 'string',
    },
    {
      widgetId: 'q_surgery',
      fieldKey: 'hasPastSurgeries',
      section: 'medicalHistory',
      targetKey: 'hasPastSurgeries',
      transform: 'string',
    },
    {
      widgetId: 'wYY51rKJgr4C5nH2FxihH9',
      fieldKey: 'surgeryDetails',
      section: 'medicalHistory',
      targetKey: 'surgeryDetails',
      transform: 'string',
    },

    // --- Section: Family Clinical History (custom_family_clinical_history_json) ---
    {
      widgetId: 'q_family_disease',
      fieldKey: 'familyHasChronicDiseases',
      section: 'familyHistory',
      targetKey: 'familyHasChronicDiseases',
      transform: 'string',
    },
    {
      widgetId: '1DFRxZQp6ynfH1herryZtQ',
      fieldKey: 'diseaseNature',
      section: 'familyHistory',
      targetKey: 'diseaseNature',
      transform: 'string',
    },
    {
      widgetId: 'd64mxWmRL8NuvYLvAbGG4h',
      fieldKey: 'familyWeightTrend',
      section: 'familyHistory',
      targetKey: 'familyWeightTrend',
      transform: 'string',
    },
    {
      widgetId: 'egV2',
      fieldKey: 'familyAverageWeightKg',
      section: 'familyHistory',
      targetKey: 'familyAverageWeightKg',
      transform: 'string',
    },
    {
      widgetId: '3N76PYVxXswdN2PVTDgbqv',
      fieldKey: 'familyAverageWeightKg',
      section: 'familyHistory',
      targetKey: 'familyAverageWeightKg',
      transform: 'string',
    },
  ],
};
