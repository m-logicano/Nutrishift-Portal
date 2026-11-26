import type { ExtractedVitals, IFormSchemaAdapter, WebhookQuestion } from '@/config/forms/registry';

function normalizeArabicText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ة]/g, 'ه')
    .replace(/[ى]/g, 'ي');
}

export class GoogleFormsSchemaAdapter implements IFormSchemaAdapter {
  readonly adapterKey = 'google_forms_v1';
  readonly labelAr = 'محول استمارات Google Forms للتقييم';
  readonly labelEn = 'Google Forms Assessment Adapter';

  extractSections(questions: WebhookQuestion[]): Record<string, unknown> {
    const personalHistory: Record<string, unknown> = {};
    const medicalHistory: Record<string, unknown> = {};
    const dietaryHabits: Record<string, unknown> = {};
    const generalQuestions: Record<string, unknown> = {};

    for (const q of questions) {
      if (q.value === undefined || q.value === null || String(q.value).trim() === '') {
        continue;
      }

      const title = (q.name || q.id || '').trim();
      const normalized = normalizeArabicText(title);

      // Personal / demographic
      if (
        normalized.includes('اسم') ||
        normalized.includes('name') ||
        normalized.includes('هاتف') ||
        normalized.includes('phone') ||
        normalized.includes('موبايل') ||
        normalized.includes('مهنه') ||
        normalized.includes('عمل') ||
        normalized.includes('job') ||
        normalized.includes('occupation')
      ) {
        personalHistory[title] = q.value;
      }
      // Medical / clinical
      else if (
        normalized.includes('مرض') ||
        normalized.includes('امراض') ||
        normalized.includes('سكر') ||
        normalized.includes('ضغط') ||
        normalized.includes('ادويه') ||
        normalized.includes('علاج') ||
        normalized.includes('حساسيه') ||
        normalized.includes('عمليه') ||
        normalized.includes('جراحه') ||
        normalized.includes('medical') ||
        normalized.includes('disease') ||
        normalized.includes('medication') ||
        normalized.includes('allerg') ||
        normalized.includes('surgery')
      ) {
        medicalHistory[title] = q.value;
      }
      // Dietary & lifestyle
      else if (
        normalized.includes('وجب') ||
        normalized.includes('اكل') ||
        normalized.includes('طعام') ||
        normalized.includes('ماء') ||
        normalized.includes('مياه') ||
        normalized.includes('سائل') ||
        normalized.includes('سوائل') ||
        normalized.includes('رياض') ||
        normalized.includes('نشاط') ||
        normalized.includes('حرك') ||
        normalized.includes('diet') ||
        normalized.includes('meal') ||
        normalized.includes('food') ||
        normalized.includes('water') ||
        normalized.includes('activity') ||
        normalized.includes('exercise')
      ) {
        dietaryHabits[title] = q.value;
      } else {
        generalQuestions[title] = q.value;
      }
    }

    return {
      personalHistory,
      medicalHistory,
      dietaryHabits,
      generalQuestions,
    };
  }

  extractVitals(questions: WebhookQuestion[]): ExtractedVitals {
    const vitals: ExtractedVitals = {
      heightCm: null,
      weightKg: null,
      age: null,
      gender: null,
    };

    for (const q of questions) {
      const title = (q.name || '').trim();
      const normalizedTitle = normalizeArabicText(title);
      const val = q.value;
      if (val === undefined || val === null || val === '') continue;

      // Height: Matches 'طول', 'height', 'height_cm', etc.
      if (normalizedTitle.includes('طول') || normalizedTitle.includes('height')) {
        const parsed = parseFloat(String(val).replace(/[^0-9.]/g, ''));
        if (!isNaN(parsed) && parsed >= 40 && parsed <= 250) {
          vitals.heightCm = parsed;
        }
      }
      // Weight: Matches 'وزن', 'weight', 'weight_kg', etc.
      else if (normalizedTitle.includes('وزن') || normalizedTitle.includes('weight')) {
        const parsed = parseFloat(String(val).replace(/[^0-9.]/g, ''));
        if (!isNaN(parsed) && parsed >= 20 && parsed <= 350) {
          vitals.weightKg = parsed;
        }
      }
      // Age: Matches 'عمر', 'سن', 'age'
      else if (normalizedTitle.includes('عمر') || normalizedTitle.includes('سن') || normalizedTitle.includes('age')) {
        const parsed = parseInt(String(val).replace(/[^0-9]/g, ''), 10);
        if (!isNaN(parsed) && parsed >= 1 && parsed <= 120) {
          vitals.age = parsed;
        }
      }
      // Gender: Matches 'نوع', 'جنس', 'gender', 'sex'
      else if (
        normalizedTitle.includes('نوع') ||
        normalizedTitle.includes('جنس') ||
        normalizedTitle.includes('gender') ||
        normalizedTitle.includes('sex')
      ) {
        const s = normalizeArabicText(String(val).trim());
        // Check Female first so that 'female' is not matched by 'male' substring!
        if (s.includes('انثي') || s.includes('female') || s === 'f') {
          vitals.gender = 'Female';
        } else if (s.includes('ذكر') || s.includes('male') || s === 'm') {
          vitals.gender = 'Male';
        }
      }
    }

    return vitals;
  }

  computeCompleteness(questions: WebhookQuestion[]): number {
    if (!questions || questions.length === 0) return 0;
    const answered = questions.filter(
      (q) => q.value !== undefined && q.value !== null && String(q.value).trim() !== ''
    ).length;
    return Math.round((answered / questions.length) * 100);
  }
}
