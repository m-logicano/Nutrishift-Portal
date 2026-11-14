import { describe, it, expect } from 'vitest';
import { adaptFilloutSubmission } from '../fillout.adapter';

describe('fillout.adapter', () => {
  it('maps questions into structured 6-section schema using declarative mappings', () => {
    const questions = [
      { id: 'epUeujBqgnAPFFc3mQGyJk', name: 'الاسم', type: 'ShortAnswer', value: 'سارة أحمد' },
      { id: 'uLGaRgaWL9N6MuwWLSoddE', name: 'رقم الهاتف', type: 'PhoneNumber', value: '01012345678' },
      { id: 'fav_veg_widget', name: 'الخضروات المفضلة', type: 'ShortAnswer', value: 'خيار، طماطم' },
      { id: 'meals_day_widget', name: 'عدد الوجبات', type: 'NumberInput', value: 3 },
      { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن الحالي', type: 'NumberInput', value: 75 },
    ];

    const sections = adaptFilloutSubmission('evu5SnvQzaus', questions);

    expect(sections.personalHistory.fullName).toBe('سارة أحمد');
    expect(sections.personalHistory.phone).toBe('01012345678');
    expect(sections.foodPreferences.favoriteVegetables).toBe('خيار، طماطم');
    expect(sections.dietaryHabits.mealsPerDay).toBe(3);
    expect(sections.obesityActivity.currentWeightKg).toBe(75);
  });
});
