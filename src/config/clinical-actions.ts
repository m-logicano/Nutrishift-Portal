export const CLINICAL_ACTION_CATEGORIES = [
  'medical_condition',
  'eating_behavior',
  'anthropometry',
  'lifestyle',
  'allergy',
] as const;
export type ClinicalActionCategory = (typeof CLINICAL_ACTION_CATEGORIES)[number];

export const CLINICAL_ACTION_TYPES = [
  'dietary_protocol',
  'allergen_exclusion',
  'caloric_density',
  'lifestyle_modification',
] as const;
export type ClinicalActionType = (typeof CLINICAL_ACTION_TYPES)[number];

export const CONDITION_OPERATORS = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'in',
  'truthy',
] as const;
export type ConditionOperator = (typeof CONDITION_OPERATORS)[number];

export interface ConditionRuleLogic {
  field: string;
  operator: ConditionOperator;
  value?: string | number | boolean | string[];
}

export interface ClinicalActionRuleSeed {
  id: string;
  ruleName: string;
  category: ClinicalActionCategory;
  targetConditionCode: string;
  conditionLogic: ConditionRuleLogic[];
  actionType: ClinicalActionType;
  actionTitleAr: string;
  actionTitleEn: string;
  actionDescriptionAr: string;
  actionDescriptionEn: string;
  dietaryTags: string[];
  severity: 'advisory' | 'important' | 'critical';
  priority: number;
  isActive: boolean;
}

/**
 * 6 Initial Baseline Clinical Action Rules
 */
export const BASELINE_CLINICAL_ACTION_RULES: ClinicalActionRuleSeed[] = [
  {
    id: 'rule-early-hunger-volumetric',
    ruleName: 'Early Postprandial Hunger (< 2h) -> High-Volume Volumetric Protocol',
    category: 'eating_behavior',
    targetConditionCode: 'EARLY_HUNGER',
    conditionLogic: [
      {
        field: 'eatingBehavior.earlyHunger',
        operator: 'eq',
        value: 'yes',
      },
    ],
    actionType: 'dietary_protocol',
    actionTitleAr: 'بروتوكول الشبع الحجمي (Volumetric Diet)',
    actionTitleEn: 'High-Volume Volumetric Protocol',
    actionDescriptionAr:
      'المريض يعاني من الجوع المبكر خلال أقل من ساعتين بعد الوجبة. يوصى بزيادة كثافة الأطعمة الحجمية قليلة السعرات (الخضار الورقية، السلطات الطازجة، الشوربات الصافية، البروتينات الخالية من الدهون، والكربوهيدرات المعقدة ذات المؤشر الجلايسيمي المنخفض) لتعزيز امتلاء المعدة وإطالة الشبع.',
    actionDescriptionEn:
      'Patient experiences early hunger (< 2 hours after meals). Recommend high-volume, low-caloric density foods (leafy greens, fresh salads, clear broths, lean proteins, low-GI complex carbs) to maximize gastric distension and prolong satiety.',
    dietaryTags: ['volumetric', 'high-fiber', 'satiety-dense', 'low-caloric-density'],
    severity: 'important',
    priority: 10,
    isActive: true,
  },
  {
    id: 'rule-underweight-caloric-density',
    ruleName: 'Underweight (BMI < 18.5) -> High-Caloric-Density Protocol',
    category: 'anthropometry',
    targetConditionCode: 'UNDERWEIGHT',
    conditionLogic: [
      {
        field: 'latestVitals.bmi',
        operator: 'lt',
        value: 18.5,
      },
    ],
    actionType: 'caloric_density',
    actionTitleAr: 'بروتوكول الأطعمة عالية الكثافة السعراتية قليلة الحجم',
    actionTitleEn: 'High-Caloric-Density Protocol for Underweight',
    actionDescriptionAr:
      'المريض يعاني من نقص الوزن (مؤشر كتلة الجسم أقل من 18.5). تجنب الأطعمة الضخمة التي تملأ المعدة بسرعة بسعرات ضئيلة. ركز على الدهون الصحية والمكسرات، زبدة الفول السوداني، الأفوكادو، زيت الزيتون، والعصائر الطبيعية المركزة لرفع السعرات دون التسبب في الشبع المبكر.',
    actionDescriptionEn:
      'Patient is underweight (BMI < 18.5). Avoid high-volume filling foods that provide minimal calories. Prioritize healthy calorie-dense foods (raw nuts, nut butters, avocados, extra virgin olive oil, and fortified smoothies) to achieve surplus without early satiety.',
    dietaryTags: ['high-caloric-density', 'calorie-surplus', 'nutrient-dense'],
    severity: 'important',
    priority: 20,
    isActive: true,
  },
  {
    id: 'rule-ibs-low-fodmap',
    ruleName: 'Irritable Bowel Syndrome (IBS) -> Low-FODMAP Diet Protocol',
    category: 'medical_condition',
    targetConditionCode: 'IBS',
    conditionLogic: [
      {
        field: 'clinicalConditionTags',
        operator: 'contains',
        value: 'IBS',
      },
    ],
    actionType: 'dietary_protocol',
    actionTitleAr: 'حمية منخفضة الفودماب للقولون العصبي (Low-FODMAP Diet)',
    actionTitleEn: 'Low-FODMAP Diet for Irritable Bowel Syndrome',
    actionDescriptionAr:
      'المريض يعاني من متلازمة القولون العصبي (IBS). تطبيق مرحلة الإقصاء للكربوهيدرات القابلة للتخمر (FODMAPs) لمدة 4 إلى 6 أسابيع (استبعاد الثوم، البصل، البقوليات غير المنقوعة، واللاكتوز) مع الانتقال التدريجي لمرحلة إعادة الإدخال لتحديد المحفزات الشخصية.',
    actionDescriptionEn:
      'Patient presents with IBS. Implement strict 4-6 week Low-FODMAP elimination phase (exclude garlic, onions, unsoaked legumes, high-lactose dairy), followed by structured reintroduction to identify individual gut triggers.',
    dietaryTags: ['low-fodmap', 'gut-friendly', 'digestive-health'],
    severity: 'important',
    priority: 30,
    isActive: true,
  },
  {
    id: 'rule-active-allergies-exclusion',
    ruleName: 'Known Allergies -> Strict Allergen Exclusion',
    category: 'allergy',
    targetConditionCode: 'ALLERGIES',
    conditionLogic: [
      {
        field: 'allergies',
        operator: 'truthy',
      },
    ],
    actionType: 'allergen_exclusion',
    actionTitleAr: 'استبعاد تام لمسببات الحساسية المصرحة',
    actionTitleEn: 'Strict Allergen & Cross-Contamination Exclusion',
    actionDescriptionAr:
      'تم تسجيل حساسيات مؤكدة في الملف الطبي. يجب استبعاد جميع المكونات المسببة للحساسية بشكل قاطع من خطة الوجبات وبدائل الأطعمة، والتنبيه على قراءة بطاقات المكونات والتحقق من التلوث التبادلي.',
    actionDescriptionEn:
      'Active allergies documented in medical profile. Strictly eliminate confirmed allergens and derived products from the meal plan, with explicit patient education on cross-contamination.',
    dietaryTags: ['allergen-free', 'strict-exclusion'],
    severity: 'critical',
    priority: 5,
    isActive: true,
  },
  {
    id: 'rule-emotional-eating-support',
    ruleName: 'Emotional Eating -> Behavioral Nutrition Protocol',
    category: 'eating_behavior',
    targetConditionCode: 'EMOTIONAL_EATING',
    conditionLogic: [
      {
        field: 'eatingBehavior.emotionalEating',
        operator: 'truthy',
      },
    ],
    actionType: 'lifestyle_modification',
    actionTitleAr: 'استراتيجية التعامل مع الأكل العاطفي والتوتر',
    actionTitleEn: 'Behavioral Cognitive Nutrition for Emotional Eating',
    actionDescriptionAr:
      'أفاد المريض بارتباط تناول الطعام بالحالة النفسية أو نوبات التوتر. دمج استراتيجيات الأكل الواعي (Mindful Eating)، وتوفير بدائل منخفضة السعرات لنوبات الرغبة (Crunchy/Chewy low-cal alternatives)، وتأخير الوجبة لمدة 15 دقيقة مع شرب كوب ماء كبير.',
    actionDescriptionEn:
      'Patient reports psychological or stress-triggered eating patterns. Incorporate mindful eating techniques, low-calorie crunch/chew craving substitutes, and a 15-minute delay rule with hydration.',
    dietaryTags: ['mindful-eating', 'behavioral-nutrition', 'stress-management'],
    severity: 'advisory',
    priority: 40,
    isActive: true,
  },
  {
    id: 'rule-sedentary-neat-elevation',
    ruleName: 'Sedentary Lifestyle -> NEAT Elevation Protocol',
    category: 'lifestyle',
    targetConditionCode: 'SEDENTARY',
    conditionLogic: [
      {
        field: 'lifestyleActivity.dailyActivityLevel',
        operator: 'contains',
        value: 'خامل',
      },
    ],
    actionType: 'lifestyle_modification',
    actionTitleAr: 'بروتوكول رفع معدل النشاط غير الرياضي (NEAT)',
    actionTitleEn: 'Non-Exercise Activity Thermogenesis (NEAT) Elevation',
    actionDescriptionAr:
      'نمط حياة قليل الحركة أو مكتبي. التركيز على زيادة خطوات المشي اليومية تدريجياً (من 6,000 إلى 8,000 خطوة)، والوقوف لمدة دقيقتين كل ساعة جلوس، واستخدام السلالم لرفع الحرق الأساسي دون إجهاد أولي.',
    actionDescriptionEn:
      'Sedentary or desk-bound routine. Prescribe gradual increase in daily baseline steps (6,000 - 8,000), standing breaks for 2 minutes every hour, and NEAT maximization.',
    dietaryTags: ['neat-elevation', 'step-goals', 'lifestyle-activity'],
    severity: 'advisory',
    priority: 50,
    isActive: true,
  },
];
