import { describe, it, expect } from 'vitest';
import { GoogleFormsSchemaAdapter } from '../google-forms.adapter';

describe('GoogleFormsSchemaAdapter', () => {
  const adapter = new GoogleFormsSchemaAdapter();

  it('exposes correct metadata and adapterKey', () => {
    expect(adapter.adapterKey).toBe('google_forms_v1');
    expect(adapter.labelAr).toContain('Google Forms');
    expect(adapter.labelEn).toContain('Google Forms');
  });

  it('extracts vitals correctly from Arabic and English questions', () => {
    const questions = [
      { id: 'entry.101', name: 'الوزن الحالي (كجم)', type: 'TEXT', value: '82.5 كجم' },
      { id: 'entry.102', name: 'الطول (سم)', type: 'TEXT', value: '178' },
      { id: 'entry.103', name: 'السن / العمر', type: 'TEXT', value: '34' },
      { id: 'entry.104', name: 'النوع (الجنس)', type: 'RADIO', value: 'ذكر' },
    ];

    const vitals = adapter.extractVitals(questions);

    expect(vitals.weightKg).toBe(82.5);
    expect(vitals.heightCm).toBe(178);
    expect(vitals.age).toBe(34);
    expect(vitals.gender).toBe('Male');
  });

  it('extracts female gender and English vital labels correctly', () => {
    const questions = [
      { id: '1', name: 'Current Weight', type: 'TEXT', value: '64' },
      { id: '2', name: 'Height', type: 'TEXT', value: '165' },
      { id: '3', name: 'Age', type: 'TEXT', value: '28' },
      { id: '4', name: 'Gender', type: 'RADIO', value: 'Female' },
    ];

    const vitals = adapter.extractVitals(questions);

    expect(vitals.weightKg).toBe(64);
    expect(vitals.heightCm).toBe(165);
    expect(vitals.age).toBe(28);
    expect(vitals.gender).toBe('Female');
  });

  it('categorizes questions into clinical sections', () => {
    const questions = [
      { id: 'entry.1', name: 'الاسم بالكامل', type: 'TEXT', value: 'محمود علي' },
      { id: 'entry.2', name: 'رقم الهاتف للتواصل', type: 'TEXT', value: '01099887766' },
      { id: 'entry.3', name: 'هل تعاني من أي أمراض مزمنة أو سكر؟', type: 'PARAGRAPH_TEXT', value: 'لا يوجد' },
      { id: 'entry.4', name: 'ما هي عاداتك في شرب الماء؟', type: 'TEXT', value: '2 لتر يومياً' },
      { id: 'entry.5', name: 'أي ملاحظات أخرى تود إضافتها؟', type: 'TEXT', value: 'أرغب بإنقاص 10 كجم' },
    ];

    const sections = adapter.extractSections(questions);

    expect(sections.personalHistory).toHaveProperty('الاسم بالكامل', 'محمود علي');
    expect(sections.personalHistory).toHaveProperty('رقم الهاتف للتواصل', '01099887766');
    expect(sections.medicalHistory).toHaveProperty('هل تعاني من أي أمراض مزمنة أو سكر؟', 'لا يوجد');
    expect(sections.dietaryHabits).toHaveProperty('ما هي عاداتك في شرب الماء؟', '2 لتر يومياً');
    expect(sections.generalQuestions).toHaveProperty('أي ملاحظات أخرى تود إضافتها؟', 'أرغب بإنقاص 10 كجم');
  });

  it('calculates completeness percentage correctly', () => {
    const questions = [
      { id: '1', name: 'Q1', type: 'TEXT', value: 'Answer 1' },
      { id: '2', name: 'Q2', type: 'TEXT', value: '' },
      { id: '3', name: 'Q3', type: 'TEXT', value: null },
      { id: '4', name: 'Q4', type: 'TEXT', value: 'Answer 4' },
    ];

    expect(adapter.computeCompleteness(questions)).toBe(50);
  });
});
