/**
 * 5 Clinical Profile Variants for Fast Assessment Form Testing
 * Covers:
 *   1. evu5SnvQzaus (Fillout: Primary Nutritional Assessment)
 *   2. nutrishift-food-recall-72h (Google Forms: 72-Hour Food Recall)
 *   3. aevNFNY2Gcus (Fillout: Primary Symptoms & Complaints)
 */

export type VariantKey =
  | 'weight-loss'
  | 'insulin-resistance'
  | 'gut-ibs'
  | 'athlete'
  | 'pcos-hormonal';

export interface PatientContext {
  appointmentId: string;
  patientCode: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
}

export interface VariantProfile {
  key: VariantKey;
  label: string;
  age: number;
  gender: string;
  weightKg: number;
  heightCm: number;
  primaryFormQuestions: (ctx: PatientContext) => Array<{ id: string; name: string; type: string; value: unknown }>;
  foodRecallAnswers: () => Record<string, string>;
  symptomsFormQuestions: (ctx: PatientContext) => Array<{ id: string; name: string; type: string; value: unknown }>;
}

export const ASSESSMENT_VARIANTS: Record<VariantKey, VariantProfile> = {
  'weight-loss': {
    key: 'weight-loss',
    label: 'Weight Loss / Obesity (إنقاص الوزن)',
    age: 32,
    gender: 'أنثى',
    weightKg: 92,
    heightCm: 163,
    primaryFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'phone', name: 'رقم الهاتف', type: 'PhoneNumber', value: ctx.patientPhone },
      { id: 'age', name: 'السن', type: 'NumberInput', value: 32 },
      { id: 'gender', name: 'الجنس', type: 'MultipleChoice', value: 'أنثى' },
      { id: 'currentWeightKg', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 92 },
      { id: 'currentHeightCm', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 163 },
      { id: 'goal', name: 'الهدف الرئيسي', type: 'MultipleChoice', value: 'إنقاص الوزن' },
      { id: 'activityLevel', name: 'مستوى النشاط البدني', type: 'MultipleChoice', value: 'خامل / عمل مكتبي' },
      { id: 'waterIntake', name: 'كمية شرب المياه يومياً', type: 'ShortAnswer', value: 'لتر واحد تقريباً' },
      { id: 'medicalHistory', name: 'التاريخ المرضي', type: 'LongAnswer', value: 'لا يوجد أمراض مزمنة، إرهاق خفيف مع المجهود' },
    ],
    foodRecallAnswers: () => ({
      'وجبة الإفطار - اليوم الأول': '2 رغيف بلدي + فول بالزيت + طعمية + شاي بسكر (ملعقتين)',
      'وجبة الغداء - اليوم الأول': 'طبق أرز كبير + فراخ محمرة + بطاطس مقلية + بيبسي',
      'وجبة العشاء - اليوم الأول': 'بيتزا جبن أو 2 سندوتش جبنة رومي + شيبسي',
      'وجبة الإفطار - اليوم الثاني': 'كرواسون بالشوكولاتة + نسكافيه بلبن وسكر',
      'وجبة الغداء - اليوم الثاني': 'مكرونة بشاميل + لحمة مفرومة + سلطة خضراء',
      'وجبة العشاء - اليوم الثاني': 'زبادي + بسكويت شاي',
      'وجبة الإفطار - اليوم الثالث': 'فطير مشلتت + عسل وجبنة قديمة',
      'وجبة الغداء - اليوم الثالث': 'سمك مقلي + أرز صيادية + طحينة',
      'وجبة العشاء - اليوم الثالث': 'سندوتش شاورما + عصير معلب',
      'كمية المياه والسناكس': 'لتر ماء يومياً، حلويات أو شوكولاتة مساءً',
    }),
    symptomsFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'mainComplaint', name: 'الشكوى الرئيسية', type: 'LongAnswer', value: 'زيادة الوزن وصعوبة النزول مع إرهاق عام' },
      { id: 'anemiaSymptoms', name: 'أعراض الأنيميا', type: 'Checkboxes', value: ['إرهاق وتعب مستمر', 'دوخة خفيفة'] },
      { id: 'giSymptoms', name: 'أعراض الجهاز الهضمي', type: 'Checkboxes', value: ['انتفاخ بعد الأكل'] },
    ],
  },

  'insulin-resistance': {
    key: 'insulin-resistance',
    label: 'Insulin Resistance / Pre-diabetes (مقاومة الأنسولين)',
    age: 41,
    gender: 'ذكر',
    weightKg: 104,
    heightCm: 175,
    primaryFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'phone', name: 'رقم الهاتف', type: 'PhoneNumber', value: ctx.patientPhone },
      { id: 'age', name: 'السن', type: 'NumberInput', value: 41 },
      { id: 'gender', name: 'الجنس', type: 'MultipleChoice', value: 'ذكر' },
      { id: 'currentWeightKg', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 104 },
      { id: 'currentHeightCm', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 175 },
      { id: 'goal', name: 'الهدف الرئيسي', type: 'MultipleChoice', value: 'ضبط السكر ومقاومة الأنسولين' },
      { id: 'activityLevel', name: 'مستوى النشاط البدني', type: 'MultipleChoice', value: 'مشي خفيف مرتين أسبوعياً' },
      { id: 'waterIntake', name: 'كمية شرب المياه يومياً', type: 'ShortAnswer', value: '1.5 لتر' },
      { id: 'medicalHistory', name: 'التاريخ المرضي', type: 'LongAnswer', value: 'مقاومة أنسولين، HbA1c 6.1%، نعاس شديد بعد الوجبات' },
    ],
    foodRecallAnswers: () => ({
      'وجبة الإفطار - اليوم الأول': 'تخطي الإفطار، قهوة سادة فقط',
      'وجبة الغداء - اليوم الأول': 'أرز أبيض + كفتة مشوية + عيش بلدي + كنافة',
      'وجبة العشاء - اليوم الأول': 'مكرونة بالصلصة + جبنة بيضاء + عيش فينو',
      'وجبة الإفطار - اليوم الثاني': '2 توست أبيض + مربى + جبنة مثلثات + شاي بلبن',
      'وجبة الغداء - اليوم الثاني': 'محشي كرنب + لحمة مسلوقة + شوربة',
      'وجبة العشاء - اليوم الثاني': 'فول بالزيت + رغيف بلدي',
      'وجبة الإفطار - اليوم الثالث': 'بدون إفطار، عصير برتقال معلب',
      'وجبة الغداء - اليوم الثالث': 'كشري مصري طبق كبير + دقة',
      'وجبة العشاء - اليوم الثالث': 'بطاطس محمرة + جبنة رومي',
      'كمية المياه والسناكس': '1.5 لتر ماء، شغف للسكريات بعد العصر',
    }),
    symptomsFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'mainComplaint', name: 'الشكوى الرئيسية', type: 'LongAnswer', value: 'نعاس شديد بعد الأكل، شغف للسكريات، سمنة بمنطقة البطن' },
      { id: 'anemiaSymptoms', name: 'أعراض الأنيميا', type: 'Checkboxes', value: ['تنميل في الأطراف'] },
      { id: 'giSymptoms', name: 'أعراض الجهاز الهضمي', type: 'Checkboxes', value: ['حموضة وارتجاع'] },
    ],
  },

  'gut-ibs': {
    key: 'gut-ibs',
    label: 'Gut Health / IBS (القولون العصبي والجهاز الهضمي)',
    age: 28,
    gender: 'أنثى',
    weightKg: 64,
    heightCm: 165,
    primaryFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'phone', name: 'رقم الهاتف', type: 'PhoneNumber', value: ctx.patientPhone },
      { id: 'age', name: 'السن', type: 'NumberInput', value: 28 },
      { id: 'gender', name: 'الجنس', type: 'MultipleChoice', value: 'أنثى' },
      { id: 'currentWeightKg', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 64 },
      { id: 'currentHeightCm', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 165 },
      { id: 'goal', name: 'الهدف الرئيسي', type: 'MultipleChoice', value: 'تحسين الهضم وعلاج القولون' },
      { id: 'activityLevel', name: 'مستوى النشاط البدني', type: 'MultipleChoice', value: 'متوسط (يوجا ومشي)' },
      { id: 'waterIntake', name: 'كمية شرب المياه يومياً', type: 'ShortAnswer', value: '2 لتر' },
      { id: 'medicalHistory', name: 'التاريخ المرضي', type: 'LongAnswer', value: 'قولون عصبي مزمن، انتفاخ، حساسية من الألبان والبقوليات' },
    ],
    foodRecallAnswers: () => ({
      'وجبة الإفطار - اليوم الأول': 'شوفان بالحليب + عسل + موز',
      'وجبة الغداء - اليوم الأول': 'أرز + فاصوليا بيضاء + لحمة + سلطة',
      'وجبة العشاء - اليوم الأول': 'زبادي يوناني + خيار',
      'وجبة الإفطار - اليوم الثاني': 'بيضة مسلوقة + توست أسمر + جبنة قريش',
      'وجبة الغداء - اليوم الثاني': 'صدر دجاج مشوي + خضار سوتيه (بروكلي وكوسة)',
      'وجبة العشاء - اليوم الثاني': 'شوربة عدس + عيش محمص',
      'وجبة الإفطار - اليوم الثالث': 'فول + طعمية + بصل أخضر',
      'وجبة الغداء - اليوم الثالث': 'سمك مشوي + أرز أبيض + سلطة',
      'وجبة العشاء - اليوم الثالث': 'تفاحة + حفنة لوز',
      'كمية المياه والسناكس': '2 لتر ماء، قهوة مرة صباحاً',
    }),
    symptomsFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'mainComplaint', name: 'الشكوى الرئيسية', type: 'LongAnswer', value: 'انتفاخ شديد وغازات وتقلصات بعد الأكل مع إمساك متكرر' },
      { id: 'anemiaSymptoms', name: 'أعراض الأنيميا', type: 'Checkboxes', value: ['تساقط الشعر'] },
      { id: 'giSymptoms', name: 'أعراض الجهاز الهضمي', type: 'Checkboxes', value: ['انتفاخ وغازات', 'إمساك مزمن', 'تقلصات القولون'] },
    ],
  },

  athlete: {
    key: 'athlete',
    label: 'Athlete / Muscle Gain (رياضي / زيادة الكتلة العضلية)',
    age: 25,
    gender: 'ذكر',
    weightKg: 74,
    heightCm: 180,
    primaryFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'phone', name: 'رقم الهاتف', type: 'PhoneNumber', value: ctx.patientPhone },
      { id: 'age', name: 'السن', type: 'NumberInput', value: 25 },
      { id: 'gender', name: 'الجنس', type: 'MultipleChoice', value: 'ذكر' },
      { id: 'currentWeightKg', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 74 },
      { id: 'currentHeightCm', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 180 },
      { id: 'goal', name: 'الهدف الرئيسي', type: 'MultipleChoice', value: 'زيادة الكتلة العضلية والأداء الرياضي' },
      { id: 'activityLevel', name: 'مستوى النشاط البدني', type: 'MultipleChoice', value: 'عالي (تمرين مقاومة 5 أيام أسبوعياً)' },
      { id: 'waterIntake', name: 'كمية شرب المياه يومياً', type: 'ShortAnswer', value: '3.5 لتر' },
      { id: 'medicalHistory', name: 'التاريخ المرضي', type: 'LongAnswer', value: 'سليم، يتناول واي بروتين وكرياتين' },
    ],
    foodRecallAnswers: () => ({
      'وجبة الإفطار - اليوم الأول': '4 بيضات + 80 جم شوفان + موزة + زبدة فول سوداني',
      'وجبة الغداء - اليوم الأول': '250 جم صدور دجاج + 300 جم أرز بسمتي + خضار',
      'وجبة العشاء - اليوم الأول': '200 جم لحم مشوي + بطاطا حلوة + سلطة',
      'وجبة الإفطار - اليوم الثاني': 'سكوب واي بروتين + حليب + توست أسمر + عسل',
      'وجبة الغداء - اليوم الثاني': '250 جم سمك سلمون + مكرونة + بروكلي',
      'وجبة العشاء - اليوم الثاني': 'علبة تونة + 200 جم جبنة قريش + خيار',
      'وجبة الإفطار - اليوم الثالث': '3 بيضات أومليت + أفوكادو + 2 توست',
      'وجبة الغداء - اليوم الثالث': '250 جم ستيك + أرز + سلطة خضراء',
      'وجبة العشاء - اليوم الثالث': 'زبادي يوناني + مكسرات + توت',
      'كمية المياه والسناكس': '3.5 لتر ماء، موزتين قبل التمرين',
    }),
    symptomsFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'mainComplaint', name: 'الشكوى الرئيسية', type: 'LongAnswer', value: 'شد عضلي خفيف بعد التمرين ورغبة في زيادة 4 كجم عضل صافي' },
      { id: 'anemiaSymptoms', name: 'أعراض الأنيميا', type: 'Checkboxes', value: [] },
      { id: 'giSymptoms', name: 'أعراض الجهاز الهضمي', type: 'Checkboxes', value: [] },
    ],
  },

  'pcos-hormonal': {
    key: 'pcos-hormonal',
    label: 'PCOS & Hormonal Balance (تكيس المبايض واضطراب الهرمونات)',
    age: 27,
    gender: 'أنثى',
    weightKg: 81,
    heightCm: 162,
    primaryFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'phone', name: 'رقم الهاتف', type: 'PhoneNumber', value: ctx.patientPhone },
      { id: 'age', name: 'السن', type: 'NumberInput', value: 27 },
      { id: 'gender', name: 'الجنس', type: 'MultipleChoice', value: 'أنثى' },
      { id: 'currentWeightKg', name: 'وزنك الحالي (كجم)', type: 'NumberInput', value: 81 },
      { id: 'currentHeightCm', name: 'طولك كام سنتي متر ؟', type: 'NumberInput', value: 162 },
      { id: 'goal', name: 'الهدف الرئيسي', type: 'MultipleChoice', value: 'تنظيم الهرمونات وإنقاص الوزن' },
      { id: 'activityLevel', name: 'مستوى النشاط البدني', type: 'MultipleChoice', value: 'خفيف (مشي 3 مرات أسبوعياً)' },
      { id: 'waterIntake', name: 'كمية شرب المياه يومياً', type: 'ShortAnswer', value: '1.5 لتر' },
      { id: 'medicalHistory', name: 'التاريخ المرضي', type: 'LongAnswer', value: 'تكيس مبايض، عدم انتظام الدورة الشهرية، مقاومة أنسولين خفيفة' },
    ],
    foodRecallAnswers: () => ({
      'وجبة الإفطار - اليوم الأول': '2 توست أبيض + جبنة كريمي + شاي بحليب وسكر',
      'وجبة الغداء - اليوم الأول': 'مكرونة بالصلصة + فراخ بانيه + بطاطس محمرة',
      'وجبة العشاء - اليوم الأول': 'زبادي بالفواكه + بسكويت شوفان',
      'وجبة الإفطار - اليوم الثاني': 'فول بالطحينة + رغيف بلدي + خيار',
      'وجبة الغداء - اليوم الثاني': 'أرز بالشعرية + بسلة باللحمة + سلطة',
      'وجبة العشاء - اليوم الثاني': '2 بيضة مسلوقة + طماطم + ربع رغيف',
      'وجبة الإفطار - اليوم الثالث': 'بان كيك بالعسل + قهوة لاتيه بسكر',
      'وجبة الغداء - اليوم الثالث': 'سمك فيليه مشوي + أرز أبيض + سلطة خضراء',
      'وجبة العشاء - اليوم الثالث': 'جبنة قريش + زيت زيتون + خيار',
      'كمية المياه والسناكس': '1.5 لتر ماء، شغف للحلويات قبل الدورة الشهرية',
    }),
    symptomsFormQuestions: (ctx) => [
      { id: 'fullName', name: 'الاسم', type: 'ShortAnswer', value: ctx.patientName },
      { id: 'mainComplaint', name: 'الشكوى الرئيسية', type: 'LongAnswer', value: 'عدم انتظام الدورة، ثبات الوزن، تساقط شعر وحبوب بالوجه' },
      { id: 'anemiaSymptoms', name: 'أعراض الأنيميا', type: 'Checkboxes', value: ['تساقط الشعر', 'إرهاق وتعب مستمر'] },
      { id: 'giSymptoms', name: 'أعراض الجهاز الهضمي', type: 'Checkboxes', value: ['انتفاخ بعد الأكل'] },
    ],
  },
};

export const VARIANT_KEYS = Object.keys(ASSESSMENT_VARIANTS) as VariantKey[];
