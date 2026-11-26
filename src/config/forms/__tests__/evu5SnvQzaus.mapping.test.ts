import { describe, expect, it } from 'vitest';
import { evu5SnvQzausConfig } from '../evu5SnvQzaus.config';
import { adaptFilloutSubmission } from '@/modules/assessments/infrastructure/adapters/fillout.adapter';
import { extractAssessmentAnalysis } from '@/modules/assessments/domain/vitals-extractor';

describe('evu5SnvQzaus Mapping & Extraction', () => {
  it('maps 100% of live questions with zero dropped unmapped items and extracts correct clinical flags', () => {
    // Simulated complete Fillout submission matching live evu5SnvQzaus structure
    const questions = [
      { id: '6ESX', name: 'البريد الإلكتروني', type: 'EmailInput', value: 'patient@nutrishift.app' },
      { id: 'gfBh4XYtzVMFsUW9DcQ5JP', name: 'تاريخ ملء الاستبيان', type: 'DatePicker', value: '2026-11-18' },
      { id: 'cak1eFkvnM6bHomhVbxaUF', name: 'كود المريض', type: 'ShortAnswer', value: 'PAT-2026-00008' },
      { id: 'epUeujBqgnAPFFc3mQGyJk', name: 'الاسم ثلاثي', type: 'ShortAnswer', value: 'cre vira' },
      { id: 'uLGaRgaWL9N6MuwWLSoddE', name: 'رقم الهاتف', type: 'PhoneNumber', value: '+201012864466' },
      { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'وزنك الحالي بالكيلوغرام', type: 'NumberInput', value: 115 },
      { id: 'eZ1rKq7Rz1wJ9q4wXFSzam', name: 'طولك بالسنتيمتر', type: 'NumberInput', value: 160 },
      // Eating Behavior
      { id: 'uh8AJE4VTHXBFfKkCVbCMF', name: 'هل بتجوع بعد الوجبة بساعتين؟', type: 'Dropdown', value: 'نعم' },
      { id: 'tu9uNWgYcB4wgbBRUuRj6a', name: 'الأكل عند الزعل أو التوتر', type: 'ShortAnswer', value: 'سناك بالليل' },
      { id: 'mrG6iyyQhNE3AtEKHrUyqA', name: 'عدد وجباتك في اليوم', type: 'NumberInput', value: 3 },
      { id: 'q1wXJpbvZ7N1BrmtL5QRfZ', name: 'كمية شرب المياه يومياً', type: 'NumberInput', value: 3 },
      { id: 'q_fast_food', name: 'معدل تناول الوجبات السريعة', type: 'Dropdown', value: 'نادراً' },
      { id: 'q_soda', name: 'تناول المشروبات الغازية', type: 'Dropdown', value: 'لا' },
      { id: 'hiDLFDRTKBBHfJANQfMgJ6', name: 'الكافيين والقهوة', type: 'NumberInput', value: 2 },
      { id: 'woHVFpKp6na7H5Ft1U24HB', name: 'الميل للسكريات أو الموالح', type: 'Dropdown', value: 'الحوادق' },
      // Dietary Preferences
      { id: '4oY5', name: 'وجبات بدون عيش', type: 'CheckboxGroup', value: ['بيض بالخضار', 'سمك مشوي'] },
      { id: 'pV6X', name: 'روتين وجبات بدون عيش', type: 'CheckboxGroup', value: ['الفطار', 'الغداء'] },
      // Weight History
      { id: '5T9rJMJeidN65Sav5Lj81P', name: 'طبيعة الجسم في الطفولة', type: 'Dropdown', value: 'نحيف' },
      { id: 'hQJ8iw1RzPtFvBzDM5S6FX', name: 'الوزن خلال العام الماضي', type: 'NumberInput', value: 80 },
      { id: 'he9GXdDsBpH2FuPcmjyw8U', name: 'أعلى وزن وصلت له', type: 'NumberInput', value: 115 },
      { id: 'rhEdscyez2Zm5KVsPuLovq', name: 'أقل وزن وصلت له', type: 'NumberInput', value: 65 },
      { id: 'q_prev_diet', name: 'هل عملت دايت قبل كدة؟', type: 'Dropdown', value: 'نعم' },
      { id: 'uB31DpoMeRpP7UshLGgjU4', name: 'عدد مرات الدايت السابقة', type: 'NumberInput', value: 3 },
      { id: 'g33bopGFG5fRQGoBQqEbq2', name: 'مدة الالتزام بالدايت', type: 'ShortAnswer', value: '6 شهور' },
      { id: 'pfMqkh9B8pogtp4wXFSzam', name: 'أكبر وزن نزلته', type: 'NumberInput', value: 20 },
      { id: 'q_diet_method', name: 'طريقة الدايت الناجحة', type: 'ShortAnswer', value: 'سعرات حرارية متوازنة' },
      // Lifestyle Activity
      { id: 'q_physical_activity', name: 'هل تمارس رياضة؟', type: 'Dropdown', value: 'نعم' },
      { id: '4ARWgkJEBqQwwDUyJiWqjD', name: 'مرات التمرين في الأسبوع', type: 'NumberInput', value: 3 },
      { id: 'ctLx66JmLUQcJ1aF94ZMdA', name: 'طبيعة الحركة اليومية', type: 'Dropdown', value: 'متوسط' },
      { id: 'gw2rqqNFzfDnzPk8S2hn3F', name: 'طبيعة العمل', type: 'ShortAnswer', value: 'مكتبي' },
      { id: '7rYQdAUKQuA9PayGeyKJHy', name: 'مشاكل النوم', type: 'Dropdown', value: 'لا' },
      { id: 'iAttoSgFNRnXbGbMbH2GDg', name: 'التوتر أو القلق', type: 'Dropdown', value: 'أحياناً' },
      { id: 'q_smoking', name: 'التدخين', type: 'Dropdown', value: 'لا' },
      // Medical History
      { id: '2CgWh8WAvuZ3BFjkSci4JT', name: 'الأمراض المزمنة', type: 'CheckboxGroup', value: ['الأنيميا وأمراض الدم', 'أمراض كلى'] },
      { id: '7E1vWDwXE24SrGktsChqrs', name: 'أمراض مزمنة أخرى', type: 'ShortAnswer', value: 'لا' },
      { id: 'q_meds', name: 'هل تتناول أدوية بانتظام؟', type: 'Dropdown', value: 'نعم' },
      { id: 'cCaFSQEphjXGQyd25wHcek', name: 'قائمة الأدوية', type: 'Paragraph', value: 'Erastapex trio' },
      { id: 'q_herbs', name: 'أعشاب أو مكملات', type: 'ShortAnswer', value: 'لا' },
      { id: 'q_allergy', name: 'حساسية أدوية أو طعام', type: 'ShortAnswer', value: 'لا' },
      { id: 'q_surgery', name: 'عمليات سابقة', type: 'Dropdown', value: 'نعم' },
      { id: 'wYY51rKJgr4C5nH2FxihH9', name: 'تفاصيل العمليات', type: 'ShortAnswer', value: 'الزايدة' },
      // Family History
      { id: 'q_family_disease', name: 'أمراض مزمنة في العائلة', type: 'Dropdown', value: 'لا' },
      { id: 'd64mxWmRL8NuvYLvAbGG4h', name: 'طبيعة أوزان أفراد الأسرة', type: 'Dropdown', value: 'سمين' },
      { id: 'egV2', name: 'متوسط وزن الأسرة', type: 'Dropdown', value: 'اكتر من 70 كيلو' },
    ];

    const analysis = extractAssessmentAnalysis(evu5SnvQzausConfig.formId, questions);
    const sections = adaptFilloutSubmission(evu5SnvQzausConfig.formId, questions);

    // Verify 0 unmapped questions
    expect(analysis.rawUnmappedQuestions).toHaveLength(0);

    // Verify Vitals calculation
    expect(analysis.vitals.weightKg).toBe(115);
    expect(analysis.vitals.heightCm).toBe(160);
    expect(analysis.vitals.bmi).toBe(44.9);

    // Verify Clinical Flags
    expect(analysis.clinicalFlags.hasChronicDiseases).toBe(true);
    expect(analysis.clinicalFlags.hasMedications).toBe(true);
    expect(analysis.clinicalFlags.hasAllergies).toBe(false);

    // Verify Sections extraction
    expect(sections.eatingBehavior?.earlyHunger).toBe('نعم');
    expect(sections.eatingBehavior?.mealsPerDay).toBe(3);
    expect(sections.eatingBehavior?.waterLitersPerDay).toBe(3);
    expect(sections.weightHistory?.highestWeightKg).toBe(115);
    expect(sections.lifestyleActivity?.exercisesRegularly).toBe('نعم');
    expect(sections.familyHistory?.familyWeightTrend).toBe('سمين');
    expect(sections.medicalHistory?.medicationsList).toBe('Erastapex trio');
    expect(sections.foodPreferences?.breadlessMealsFeasible).toEqual(['بيض بالخضار', 'سمك مشوي']);
  });

  it('maps conditional Fillout widgets (fast food frequency/week, emotional eating checkboxes, family disease nature)', () => {
    const conditionalQuestions = [
      { id: 'q_fast_food', name: 'هل بتاكل اكل جاهز من بره', type: 'Dropdown', value: 'نعم' },
      { id: 'ipzyETtz1PQ2272DiPrEHs', name: 'كم مرة أسبوعيًا؟', type: 'NumberInput', value: 2 },
      { id: 'sdutBAoADeQyCc8G8t9h52', name: 'هل حالتك النفسية بتاثر على الاكل ؟', type: 'Checkboxes', value: ['لما بزعل نفسي بتتسد'] },
      { id: 'q_family_disease', name: 'هل يوجد أمراض مزمنة بالعائلة؟', type: 'Dropdown', value: 'نعم' },
      { id: '1DFRxZQp6ynfH1herryZtQ', name: 'طبيعة الامراض', type: 'LongAnswer', value: 'ضغط وسكر واورام ' },
    ];

    const analysis = extractAssessmentAnalysis(evu5SnvQzausConfig.formId, conditionalQuestions);
    const sections = adaptFilloutSubmission(evu5SnvQzausConfig.formId, conditionalQuestions);

    expect(analysis.rawUnmappedQuestions).toHaveLength(0);
    expect(sections.eatingBehavior?.fastFoodFrequencyPerWeek).toBe(2);
    expect(sections.eatingBehavior?.emotionalEating).toEqual(['لما بزعل نفسي بتتسد']);
    expect(sections.familyHistory?.diseaseNature).toBe('ضغط وسكر واورام');
  });
});
