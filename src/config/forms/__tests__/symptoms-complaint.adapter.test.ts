import { describe, it, expect } from 'vitest';
import { SymptomsComplaintSchemaAdapter } from '@/modules/assessments/infrastructure/adapters/symptoms-complaint.adapter';
import type { WebhookQuestion } from '@/config/forms/registry';

describe('SymptomsComplaintSchemaAdapter', () => {
  const adapter = new SymptomsComplaintSchemaAdapter();

  it('has correct metadata and adapterKey', () => {
    expect(adapter.adapterKey).toBe('symptoms_complaint_v1');
    expect(adapter.labelAr).toContain('الشكاوى والأعراض');
    expect(adapter.labelEn).toContain('Symptoms & Chief Complaints');
  });

  it('extracts up to 3 structured complaints from discrete questions', () => {
    const questions: WebhookQuestion[] = [
      { id: 'q_symptom_1', name: 'الشكوى الأولى / العرض الرئيسي', type: 'ShortAnswer', value: 'انتفاخ مزمن وعسر هضم' },
      { id: 'q_severity_1', name: 'شدة الشكوى الأولى (1-10)', type: 'Scale', value: 8 },
      { id: 'q_duration_1', name: 'مدة استمرار الشكوى الأولى', type: 'ShortAnswer', value: 'منذ شهرين' },
      { id: 'q_triggers_1', name: 'العوامل المسببة أو المفاقمة', type: 'ShortAnswer', value: 'تناول البقوليات والمقليات' },
      { id: 'q_symptom_2', name: 'الشكوى الثانية', type: 'ShortAnswer', value: 'خمول وإرهاق عام بعد الظهيرة' },
      { id: 'q_severity_2', name: 'شدة الشكوى الثانية', type: 'Scale', value: 6 },
      { id: 'q_duration_2', name: 'المدة', type: 'ShortAnswer', value: '3 أسابيع' },
      { id: 'q_symptom_3', name: 'الشكوى الثالثة', type: 'ShortAnswer', value: 'صداع نصفي متكرر' },
      { id: 'q_severity_3', name: 'شدة الشكوى الثالثة', type: 'Scale', value: 7 },
      { id: 'q_notes', name: 'ملاحظات إضافية للطبيب', type: 'LongAnswer', value: 'يزداد الصداع مع قلة النوم' },
    ];

    const sections = adapter.extractSections(questions);
    const complaints = sections.chiefComplaints as {
      items: Array<{ order: number; symptom: string; severity?: number | string | null; duration?: string | null; aggravatingFactors?: string | null }>;
      totalReported: number;
      patientGeneralRemarks?: string | null;
    };

    expect(complaints).toBeDefined();
    expect(complaints.totalReported).toBe(3);
    expect(complaints.items).toHaveLength(3);

    expect(complaints.items[0]).toEqual({
      order: 1,
      symptom: 'انتفاخ مزمن وعسر هضم',
      severity: 8,
      duration: 'منذ شهرين',
      aggravatingFactors: 'تناول البقوليات والمقليات',
      relievingFactors: null,
      notes: null,
    });

    expect(complaints.items[1].symptom).toBe('خمول وإرهاق عام بعد الظهيرة');
    expect(complaints.items[1].severity).toBe(6);

    expect(complaints.items[2].symptom).toBe('صداع نصفي متكرر');
    expect(complaints.items[2].severity).toBe(7);

    expect(complaints.patientGeneralRemarks).toBe('يزداد الصداع مع قلة النوم');
  });

  it('handles partial submissions (only 1 or 2 symptoms reported)', () => {
    const questions: WebhookQuestion[] = [
      { id: 'q_symptom_1', name: 'الشكوى الأولى', type: 'ShortAnswer', value: 'تساقط شعر مستمر' },
      { id: 'q_severity_1', name: 'الشدة', type: 'Scale', value: 9 },
    ];

    const sections = adapter.extractSections(questions);
    const complaints = sections.chiefComplaints as { items: Array<unknown>; totalReported: number };

    expect(complaints.totalReported).toBe(1);
    expect(complaints.items).toHaveLength(1);
  });

  it('extracts baseline vitals when present in questions', () => {
    const questions: WebhookQuestion[] = [
      { id: 'q_weight', name: 'الوزن الحالي (كجم)', type: 'NumberInput', value: 78.5 },
      { id: 'q_height', name: 'الطول (سم)', type: 'NumberInput', value: 172 },
      { id: 'q_age', name: 'السن', type: 'NumberInput', value: 34 },
      { id: 'q_gender', name: 'النوع', type: 'Dropdown', value: 'أنثى' },
    ];

    const vitals = adapter.extractVitals(questions);
    expect(vitals.weightKg).toBe(78.5);
    expect(vitals.heightCm).toBe(172);
    expect(vitals.age).toBe(34);
    expect(vitals.gender).toBe('Female');
  });

  it('computes completeness percentage accurately', () => {
    const questions: WebhookQuestion[] = [
      { id: '1', name: 'Q1', type: 'text', value: 'Answered' },
      { id: '2', name: 'Q2', type: 'text', value: '' },
      { id: '3', name: 'Q3', type: 'text', value: null },
      { id: '4', name: 'Q4', type: 'text', value: 'Also answered' },
    ];

    expect(adapter.computeCompleteness(questions)).toBe(50);
  });

  it('extracts complaints from live aevNFNY2Gcus Fillout form structure', () => {
    const questions: WebhookQuestion[] = [
      { id: '8Vzf', name: 'الكود', type: 'ShortAnswer', value: 'PAT-2026-00007' },
      { id: 'htAP', name: 'الاسم', type: 'ShortAnswer', value: 'محمود اورانج' },
      { id: '1Q2W', name: 'رقم الهاتف', type: 'PhoneNumber', value: '+201277831932' },
      { id: 'oUhs2pcMQ2wLijdWzM8m6V', name: 'ما هي الشكوى الرئيسية؟', type: 'LongAnswer', value: 'عسر هضم ونهجان مستمر' },
      { id: 'aJ7NKCRCZ4oG9coTDhBrJp', name: 'صحة الجهاز الهضمي والقولون - الأعراض', type: 'Checkboxes', value: ['مغص بعد الأكل', 'انتفاخ'] },
      { id: 'bgR8XDibuZhvJr7Jh4BAYS', name: 'أعراض الأنيميا', type: 'Checkboxes', value: ['دوخة', 'سقوط شعر'] },
    ];

    const sections = adapter.extractSections(questions);
    const complaints = sections.chiefComplaints as {
      items: Array<{ order: number; symptom: string }>;
      totalReported: number;
    };

    expect(complaints.totalReported).toBe(3);
    expect(complaints.items[0].symptom).toBe('عسر هضم ونهجان مستمر');
    expect(complaints.items[1].symptom).toContain('أعراض الجهاز الهضمي');
    expect(complaints.items[2].symptom).toContain('أعراض الأنيميا');
  });

  it('handles empty questions array gracefully without throwing', () => {
    const sections = adapter.extractSections([]);
    expect(sections.chiefComplaints).toBeDefined();
    expect((sections.chiefComplaints as { totalReported: number }).totalReported).toBe(0);
    expect(adapter.computeCompleteness([])).toBe(0);
  });

  it('extracts all 5 verified Fillout aevNFNY2Gcus steps and filters "لا يوجد" from chiefComplaints', () => {
    const questions: WebhookQuestion[] = [
      { id: 'code_id', name: 'الكود', type: 'ShortAnswer', value: 'PAT-2026-00010' },
      { id: 'name_id', name: 'الاسم', type: 'ShortAnswer', value: 'ندى علي' },
      { id: 'email_id', name: 'البريد الإلكتروني', type: 'EmailInput', value: 'nada@example.com' },
      { id: 'phone_id', name: 'رقم الهاتف', type: 'PhoneNumber', value: '+201012345678' },
      { id: 'main_id', name: 'ما هي الشكوى الرئيسية؟', type: 'LongAnswer', value: 'دوخة وخمول مستمر' },
      { id: 'anemia_id', name: 'هل بتحس بأي عرض من أعراض الأنيميا دي؟', type: 'Checkboxes', value: ['هبوط', 'دوخة'] },
      { id: 'muscle_id', name: 'هل بتحس بأي وجع أو شد في عضلاتك أو عظامك؟', type: 'Checkboxes', value: ['لا يوجد'] },
      { id: 'gi_has', name: 'هل بتشتكي من أي مشاكل أو تعب في جهازك الهضمي؟', type: 'MultipleChoice', value: 'نعم' },
      {
        id: 'gi_list',
        name: 'علم على كل الأعراض اللي بتحس بيها:',
        type: 'Checkboxes',
        value: ['حاجة سريعة لدخول الحمام بعد الأكل مباشرة', 'مغص'],
      },
      { id: 'gi_cramps', name: 'هل بيجيلك مغص أو تقلصات بعد الأكل؟', type: 'MultipleChoice', value: 'نعم' },
      { id: 'gi_urgent', name: 'هل بتحس برغبة ملحة ومفاجئة لدخول الحمام؟', type: 'MultipleChoice', value: 'لا' },
      { id: 'urine_has', name: 'هل بتشتكي من أي مشاكل أو أعراض في البول؟', type: 'MultipleChoice', value: 'لا' },
      { id: 'urine_color', name: 'لون البول المعتاد عندك أغلب الوقت:', type: 'Dropdown', value: 'أصفر فاتح / قشي (ترطيب مثالي)' },
      { id: 'urine_pain', name: 'هل بتحس بحرقان أو ألم أثناء التبول؟', type: 'MultipleChoice', value: 'لا' },
    ];

    const sections = adapter.extractSections(questions) as Record<string, unknown>;

    expect(sections.personal_and_complaint).toEqual({
      code: 'PAT-2026-00010',
      fullName: 'ندى علي',
      email: 'nada@example.com',
      phone: '+201012345678',
      mainComplaint: 'دوخة وخمول مستمر',
    });

    expect(sections.anemia_symptoms).toEqual({
      anemiaSymptoms: ['هبوط', 'دوخة'],
    });

    expect(sections.musculoskeletal_symptoms).toEqual({
      muscleBonePain: ['لا يوجد'],
    });

    expect(sections.gi_colon_health).toEqual({
      hasGiProblems: 'نعم',
      giSymptomsChecklist: ['حاجة سريعة لدخول الحمام بعد الأكل مباشرة', 'مغص'],
      postMealCramps: 'نعم',
      urgentBowelDesire: 'لا',
    });

    expect(sections.kidney_urinary_health).toEqual({
      hasUrinaryProblems: 'لا',
      usualUrineColor: 'أصفر فاتح / قشي (ترطيب مثالي)',
      dysuriaPain: 'لا',
    });

    const complaints = sections.chiefComplaints as {
      items: Array<{ order: number; symptom: string }>;
      totalReported: number;
    };
    expect(complaints.items.some((i) => i.symptom.includes('لا يوجد'))).toBe(false);
    expect(complaints.items[0]?.symptom).toBe('دوخة وخمول مستمر');
    expect(complaints.items.some((i) => i.symptom.includes('أعراض الأنيميا'))).toBe(true);
    expect(complaints.items.some((i) => i.symptom.includes('أعراض الجهاز الهضمي'))).toBe(true);
  });

  it('handles conditional GI branch when hasGiProblems is لا without throwing or polluting chiefComplaints', () => {
    const questions: WebhookQuestion[] = [
      { id: 'main_id', name: 'ما هي الشكوى الرئيسية؟', type: 'LongAnswer', value: 'متابعة وزن روتينية' },
      { id: 'anemia_id', name: 'هل بتحس بأي عرض من أعراض الأنيميا دي؟', type: 'Checkboxes', value: ['لا يوجد'] },
      { id: 'muscle_id', name: 'هل بتحس بأي وجع أو شد في عضلاتك أو عظامك؟', type: 'Checkboxes', value: ['لا يوجد'] },
      { id: 'gi_has', name: 'هل بتشتكي من أي مشاكل أو تعب في جهازك الهضمي؟', type: 'MultipleChoice', value: 'لا' },
      { id: 'urine_has', name: 'هل بتشتكي من أي مشاكل أو أعراض في البول؟', type: 'MultipleChoice', value: 'لا' },
      { id: 'urine_color', name: 'لون البول المعتاد عندك أغلب الوقت:', type: 'Dropdown', value: 'أصفر فاتح / قشي (ترطيب مثالي)' },
      { id: 'urine_pain', name: 'هل بتحس بحرقان أو ألم أثناء التبول؟', type: 'MultipleChoice', value: 'لا' },
    ];

    const sections = adapter.extractSections(questions) as Record<string, unknown>;
    expect(sections.gi_colon_health).toEqual({ hasGiProblems: 'لا' });
    const complaints = sections.chiefComplaints as { items: Array<{ symptom: string }>; totalReported: number };
    expect(complaints.totalReported).toBe(1);
    expect(complaints.items[0]?.symptom).toBe('متابعة وزن روتينية');
  });
});
