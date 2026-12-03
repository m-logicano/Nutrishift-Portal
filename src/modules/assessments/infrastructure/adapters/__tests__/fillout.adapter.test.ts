import { describe, it, expect } from 'vitest';
import { adaptFilloutSubmission } from '../fillout.adapter';

describe('fillout.adapter', () => {
  it('maps questions into structured clinical sections using declarative mappings', () => {
    const questions = [
      { id: 'epUeujBqgnAPFFc3mQGyJk', name: 'الاسم', type: 'ShortAnswer', value: 'سارة أحمد' },
      { id: 'uLGaRgaWL9N6MuwWLSoddE', name: 'رقم الهاتف', type: 'PhoneNumber', value: '01012345678' },
      { id: '4oY5', name: 'وجبات بدون عيش', type: 'CheckboxGroup', value: ['بيض بالخضار', 'سمك مشوي'] },
      { id: 'mrG6iyyQhNE3AtEKHrUyqA', name: 'عدد الوجبات', type: 'NumberInput', value: 3 },
      { id: 'uh8AJE4VTHXBFfKkCVbCMF', name: 'الجوع المبكر', type: 'Dropdown', value: 'نعم' },
      { id: 'dc92ungwnn4JrqhCcx9SoR', name: 'بتاكل حلويات كل اد ايه ؟', type: 'MultipleChoice', value: 'كل يومين او تلاتة' },
      { id: 'xh4SLhPt7gTa3T4FZL3STc', name: 'ايه الحساسية اللي عندك (حدد)', type: 'ShortAnswer', value: 'حساسية من الجمبري' },
      { id: 'he9GXdDsBpH2FuPcmjyw8U', name: 'أعلى وزن', type: 'NumberInput', value: 75 },
    ];

    const sections = adaptFilloutSubmission('evu5SnvQzaus', questions);

    expect(sections.personalHistory.fullName).toBe('سارة أحمد');
    expect(sections.personalHistory.phone).toBe('01012345678');
    expect(sections.foodPreferences.breadlessMealsFeasible).toEqual(['بيض بالخضار', 'سمك مشوي']);
    expect(sections.eatingBehavior.mealsPerDay).toBe(3);
    expect(sections.eatingBehavior.earlyHunger).toBe('نعم');
    expect(sections.eatingBehavior.sweetsFrequency).toBe('كل يومين او تلاتة');
    expect(sections.medicalHistory.allergiesDetails).toBe('حساسية من الجمبري');
    expect(sections.weightHistory.highestWeightKg).toBe(75);
  });
});
