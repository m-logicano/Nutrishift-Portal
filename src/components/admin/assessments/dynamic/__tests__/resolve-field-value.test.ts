import { describe, it, expect } from 'vitest';
import { resolveFieldValue } from '../resolve-field-value';
import type {
  AssessmentVitals,
  InternalFormField,
  RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';

function makeField(overrides: Partial<InternalFormField> = {}): InternalFormField {
  return {
    id: 'fullName',
    labelAr: 'الاسم الكامل',
    labelEn: 'Full Name',
    type: 'text',
    required: false,
    ...overrides,
  };
}

describe('resolveFieldValue', () => {
  const cf5fSections: Record<string, unknown> = {
    personalHistory: {
      code: 'PAT-2026-00009',
      fullName: 'ندى العيانة',
      phone: '+201068181426',
    },
    obesityActivity: {},
    eatingBehavior: {
      earlyHunger: 'نعم',
      mealsPerDay: 2,
      waterLitersPerDay: 4,
      sweetsOrSavory: 'الحوادق',
    },
    foodPreferences: {
      breadlessMealsFeasible: ['فراخ + سلطة', 'لحمة + سلطة'],
    },
    weightHistory: {
      highestWeightKg: 70,
      lowestWeightKg: 50,
    },
    lifestyleActivity: {
      exercisesRegularly: 'لا',
      workNature: 'حركة بسيطة',
    },
    medicalHistory: {
      chronicDiseases: ['امساك'],
      takingMedications: 'لا',
      surgeryDetails: 'قيصريه',
    },
    familyHistory: {
      familyHasChronicDiseases: 'نعم',
      familyWeightTrend: 'متوسط',
    },
  };

  const cf5fUnmapped: RawUnmappedQuestion[] = [
    { id: 'ipzyETtz1PQ2272DiPrEHs', name: 'كم مرة أسبوعيًا؟', type: 'NumberInput', value: 2 },
    {
      id: 'sdutBAoADeQyCc8G8t9h52',
      name: 'هل حالتك النفسية بتاثر على الاكل ؟',
      type: 'Checkboxes',
      value: ['لما بزعل نفسي بتتسد'],
    },
    { id: '1DFRxZQp6ynfH1herryZtQ', name: 'طبيعة الامراض', type: 'LongAnswer', value: 'ضغط وسكر واورام ' },
  ];

  const cf5fVitals: AssessmentVitals = {
    weightKg: 59,
    heightCm: 164,
    bmi: 21.9,
    age: null,
    gender: null,
    hasChronicDiseases: true,
    hasMedications: false,
    hasAllergies: false,
    isPregnantOrLactating: false,
  };

  it('never collides Arabic field labels against rawUnmappedQuestions on empty normalized key', () => {
    // Field missing from sectionsData should return null, NOT rawUnmappedQuestions[0].value (2)
    const missingField = makeField({
      id: 'age',
      labelAr: 'السن',
      labelEn: '', // Also guard empty English label
      type: 'number',
    });

    const val = resolveFieldValue(missingField, 'personal_history', cf5fSections, cf5fUnmapped, {
      vitals: cf5fVitals,
    });

    expect(val).toBeNull();
  });

  it('resolves camelCase section objects from snake_case DB schema section IDs', () => {
    expect(
      resolveFieldValue(
        makeField({ id: 'fullName', labelAr: 'الاسم الكامل', labelEn: 'Full Name' }),
        'personal_history',
        cf5fSections,
        cf5fUnmapped
      )
    ).toBe('ندى العيانة');

    expect(
      resolveFieldValue(
        makeField({ id: 'phone', labelAr: 'الهاتف', labelEn: 'Phone Number' }),
        'personal_history',
        cf5fSections,
        cf5fUnmapped
      )
    ).toBe('+201068181426');

    expect(
      resolveFieldValue(
        makeField({ id: 'mealsPerDay', labelAr: 'عدد الوجبات', labelEn: 'Meals', type: 'number' }),
        'eating_behavior',
        cf5fSections,
        cf5fUnmapped
      )
    ).toBe(2);

    expect(
      resolveFieldValue(
        makeField({ id: 'surgeryDetails', labelAr: 'تفاصيل العمليات', labelEn: 'Surgery Details' }),
        'medical_history',
        cf5fSections,
        cf5fUnmapped
      )
    ).toBe('قيصريه');
  });

  it('resolves weight and height from vitals when obesityActivity section is empty', () => {
    const weightField = makeField({
      id: 'currentWeightKg',
      labelAr: 'الوزن الحالي (كجم)',
      labelEn: 'Current Weight (kg)',
      type: 'number',
      prefillSource: 'weightKg',
    });
    const heightField = makeField({
      id: 'currentHeightCm',
      labelAr: 'الطول (سم)',
      labelEn: 'Height (cm)',
      type: 'number',
      prefillSource: 'heightCm',
    });

    expect(
      resolveFieldValue(weightField, 'obesity_activity', cf5fSections, cf5fUnmapped, {
        vitals: cf5fVitals,
      })
    ).toBe(59);

    expect(
      resolveFieldValue(heightField, 'obesity_activity', cf5fSections, cf5fUnmapped, {
        vitals: cf5fVitals,
      })
    ).toBe(164);
  });

  it('resolves submitted identity fields when missing from sections_json', () => {
    const nameField = makeField({
      id: 'fullName',
      labelAr: 'الاسم الكامل',
      labelEn: 'Full Name',
      prefillSource: 'patientName',
    });

    expect(
      resolveFieldValue(nameField, 'personal_history', {}, [], {
        submittedIdentity: { patientName: 'سارة علي', patientPhone: '+201000000001' },
      })
    ).toBe('سارة علي');
  });

  it('resolves internal form answers stored under sections.internalAnswers', () => {
    const waterField = makeField({
      id: 'daily_water',
      labelAr: 'معدل شرب الماء اليومي',
      labelEn: 'Daily Water Intake',
      type: 'select',
    });

    expect(
      resolveFieldValue(waterField, 'lifestyle_section', {
        internalAnswers: { daily_water: '1_to_2l', commitment_scale: 0 },
      })
    ).toBe('1_to_2l');

    expect(
      resolveFieldValue(
        makeField({ id: 'commitment_scale', labelAr: 'الالتزام', labelEn: 'Commitment', type: 'scale' }),
        'lifestyle_section',
        { internalAnswers: { commitment_scale: 0 } }
      )
    ).toBe(0);
  });

  it('matches Arabic rawUnmappedQuestions by exact normalized Arabic title without false positives', () => {
    const natureField = makeField({
      id: 'disease_nature_custom',
      labelAr: 'طبيعة الامراض',
      labelEn: 'Disease Nature',
      type: 'textarea',
    });

    expect(resolveFieldValue(natureField, 'medical_history', cf5fSections, cf5fUnmapped)).toBe(
      'ضغط وسكر واورام '
    );
  });

  it('resolves orphan Fillout questions via originalQuestionAr without repeating whole-day recall across all meals', () => {
    const fastFoodFreqField = makeField({
      id: 'fastFoodFrequencyPerWeek',
      labelAr: 'مرات الوجبات السريعة أسبوعياً',
      labelEn: 'Fast Food / Week',
      type: 'number',
      originalQuestionAr: 'كم مرة أسبوعيًا؟',
    });

    const emotionalField = makeField({
      id: 'emotionalEating',
      labelAr: 'الأكل العاطفي / التوتر',
      labelEn: 'Emotional Eating',
      type: 'text',
      originalQuestionAr: 'هل حالتك النفسية بتاثر على الاكل ؟',
    });

    expect(resolveFieldValue(fastFoodFreqField, 'eating_behavior', cf5fSections, cf5fUnmapped)).toBe(2);
    expect(resolveFieldValue(emotionalField, 'eating_behavior', cf5fSections, cf5fUnmapped)).toEqual([
      'لما بزعل نفسي بتتسد',
    ]);

    const day1Unmapped: RawUnmappedQuestion[] = [
      {
        id: 'q_3',
        name: '🗓️ اليوم الأول - احكي لنا أكلت وشربت إيه بالتفصيل',
        type: 'text',
        value: 'فطار بيض، غدا فراخ، عشا زبادي',
      },
    ];
    expect(
      resolveFieldValue(
        makeField({ id: 'breakfast', labelAr: 'الإفطار', labelEn: 'Breakfast' }),
        'day_1_recall',
        {},
        day1Unmapped
      )
    ).toBe('فطار بيض، غدا فراخ، عشا زبادي');

    expect(
      resolveFieldValue(
        makeField({ id: 'lunch', labelAr: 'الغداء', labelEn: 'Lunch' }),
        'day_1_recall',
        {},
        day1Unmapped
      )
    ).toBeNull();
  });
});
