export type SectionFieldDestination =
  | 'personalHistory'
  | 'familyHistory'
  | 'medicalHistory'
  | 'foodPreferences'
  | 'dietaryHabits'
  | 'obesityActivity';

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
  formName: '1 - Primary Assessment Survey',
  platform: 'fillout',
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
    'tzChBdkQAHvvBbxzYmKqaZ', // Email (owned by Customer Registration)
    'etsVFzqZTmWAfkzqxL2giY', // Marital Status
    'tPBiEcpE4XQ4vX2XMziCmL', // Job
    'gw2rqqNFzfDnzPk8S2hn3F', // Work Nature
    'gfBh4XYtzVMFsUW9DcQ5JP', // Fill Date (webhook metadata provides timestamp)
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
  // NOTE: Verify live clinicalFlags & Sections 2-6 widget IDs via `npx tsx scripts/verify-fillout-config.ts`
  clinicalFlags: [
    {
      flag: 'hasChronicDiseases',
      widgetIds: ['chronic_check', 'chronic_list'],
      triggerValues: ['نعم', 'yes', 'true', 'مصاب'],
      notesWidgetId: 'chronic_notes',
    },
    {
      flag: 'hasMedications',
      widgetIds: ['meds_check', 'meds_list'],
      triggerValues: ['نعم', 'yes', 'true'],
      notesWidgetId: 'meds_notes',
    },
    {
      flag: 'hasAllergies',
      widgetIds: ['allergies_check', 'allergies_list'],
      triggerValues: ['نعم', 'yes', 'true'],
      notesWidgetId: 'allergies_notes',
    },
    {
      flag: 'isPregnantOrLactating',
      widgetIds: ['pregnancy_lactation_check'],
      triggerValues: ['حامل', 'مرضعة', 'pregnant', 'lactating'],
    },
  ],
  mappings: [
    // Section 1: Personal History (Pruned to identification & clinical bio-markers)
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

    // Section 2: Family History
    {
      widgetId: 'fam_chronic_widget',
      fieldKey: 'familyHasChronicDiseases',
      section: 'familyHistory',
      targetKey: 'familyHasChronicDiseases',
      transform: 'string',
    },
    {
      widgetId: 'fam_disease_nature',
      fieldKey: 'diseaseNature',
      section: 'familyHistory',
      targetKey: 'diseaseNature',
      transform: 'string',
    },
    {
      widgetId: 'fam_weight_trend',
      fieldKey: 'familyWeightTrend',
      section: 'familyHistory',
      targetKey: 'familyWeightTrend',
      transform: 'string',
    },

    // Section 3: Medical History
    {
      widgetId: 'meds_list_widget',
      fieldKey: 'medicationsList',
      section: 'medicalHistory',
      targetKey: 'medicationsList',
      transform: 'string',
    },
    {
      widgetId: 'allergies_list_widget',
      fieldKey: 'allergiesList',
      section: 'medicalHistory',
      targetKey: 'allergiesList',
      transform: 'string',
    },
    {
      widgetId: 'surgeries_widget',
      fieldKey: 'hadSurgeries',
      section: 'medicalHistory',
      targetKey: 'hadSurgeries',
      transform: 'string',
    },
    {
      widgetId: 'smoking_widget',
      fieldKey: 'isSmoking',
      section: 'medicalHistory',
      targetKey: 'isSmoking',
      transform: 'string',
    },
    {
      widgetId: 'sleep_widget',
      fieldKey: 'sleepIssues',
      section: 'medicalHistory',
      targetKey: 'sleepIssues',
      transform: 'string',
    },
    {
      widgetId: 'emotional_eating_widget',
      fieldKey: 'emotionalEating',
      section: 'medicalHistory',
      targetKey: 'emotionalEating',
      transform: 'string',
    },

    // Section 4: Food Preferences
    {
      widgetId: 'fav_veg_widget',
      fieldKey: 'favoriteVegetables',
      section: 'foodPreferences',
      targetKey: 'favoriteVegetables',
      transform: 'string',
    },
    {
      widgetId: 'fav_prot_widget',
      fieldKey: 'favoriteProteins',
      section: 'foodPreferences',
      targetKey: 'favoriteProteins',
      transform: 'string',
    },
    {
      widgetId: 'disliked_foods_widget',
      fieldKey: 'dislikedFoods',
      section: 'foodPreferences',
      targetKey: 'dislikedFoods',
      transform: 'string',
    },
    {
      widgetId: 'sweets_widget',
      fieldKey: 'sweetsCravings',
      section: 'foodPreferences',
      targetKey: 'sweetsCravings',
      transform: 'string',
    },

    // Section 5: Dietary Habits
    {
      widgetId: 'meals_day_widget',
      fieldKey: 'mealsPerDay',
      section: 'dietaryHabits',
      targetKey: 'mealsPerDay',
      transform: 'number',
    },
    {
      widgetId: 'water_liters_widget',
      fieldKey: 'waterLitersPerDay',
      section: 'dietaryHabits',
      targetKey: 'waterLitersPerDay',
      transform: 'number',
    },
    {
      widgetId: 'fast_food_widget',
      fieldKey: 'fastFoodFrequency',
      section: 'dietaryHabits',
      targetKey: 'fastFoodFrequency',
      transform: 'string',
    },

    // Section 6: Obesity & Activity
    {
      widgetId: 'weight_onset_widget',
      fieldKey: 'weightGainOnset',
      section: 'obesityActivity',
      targetKey: 'weightGainOnset',
      transform: 'string',
    },
    {
      widgetId: 'juFLKPhHPwitQcn4PWtEFm',
      fieldKey: 'currentWeightKg',
      section: 'obesityActivity',
      targetKey: 'currentWeightKg',
      transform: 'number',
    },
    {
      widgetId: 'kv37',
      fieldKey: 'currentHeightCm',
      section: 'obesityActivity',
      targetKey: 'currentHeightCm',
      transform: 'number',
    },
    {
      widgetId: 'target_weight_widget',
      fieldKey: 'targetWeightKg',
      section: 'obesityActivity',
      targetKey: 'targetWeightKg',
      transform: 'number',
    },
    {
      widgetId: 'activity_level_widget',
      fieldKey: 'dailyActivityLevel',
      section: 'obesityActivity',
      targetKey: 'dailyActivityLevel',
      transform: 'string',
    },
  ],
};
