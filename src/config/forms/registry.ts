import { evu5SnvQzausConfig, type FormConfigDefinition } from './evu5SnvQzaus.config';
import { adaptFilloutSubmission } from '@/modules/assessments/infrastructure/adapters/fillout.adapter';
import { extractAssessmentVitals } from '@/modules/assessments/domain/vitals-extractor';
import { FoodRecallSchemaAdapter } from '@/modules/assessments/infrastructure/adapters/food-recall-schema.adapter';
import { GoogleFormsSchemaAdapter } from '@/modules/assessments/infrastructure/adapters/google-forms.adapter';
import { SymptomsComplaintSchemaAdapter } from '@/modules/assessments/infrastructure/adapters/symptoms-complaint.adapter';

export interface WebhookQuestion {
  id: string;
  name: string;
  type: string;
  value: unknown;
}

export interface ExtractedVitals {
  heightCm?: number | null;
  weightKg?: number | null;
  age?: number | null;
  gender?: 'Male' | 'Female' | 'Other' | null;
}

export interface IFormSchemaAdapter {
  readonly adapterKey: string;
  readonly labelAr: string;
  readonly labelEn: string;
  extractSections(questions: WebhookQuestion[]): Record<string, unknown>;
  extractVitals(questions: WebhookQuestion[]): ExtractedVitals;
  computeCompleteness(questions: WebhookQuestion[]): number;
}

export interface IFormSchemaAdapterRegistry {
  resolve(adapterKey: string): IFormSchemaAdapter;
  listAvailable(): Array<{ adapterKey: string; labelAr: string; labelEn: string }>;
}

export class FilloutEvu5SnvQzausAdapter implements IFormSchemaAdapter {
  readonly adapterKey = 'fillout_evu5SnvQzaus_v1';
  readonly labelAr = 'محول استمارة Fillout للتقييم الشامل';
  readonly labelEn = 'Fillout Comprehensive Intake Adapter';

  extractSections(questions: WebhookQuestion[]): Record<string, unknown> {
    return adaptFilloutSubmission('evu5SnvQzaus', questions) as unknown as Record<string, unknown>;
  }

  extractVitals(questions: WebhookQuestion[]): ExtractedVitals {
    const raw = extractAssessmentVitals('evu5SnvQzaus', questions);
    return {
      heightCm: raw.heightCm,
      weightKg: raw.weightKg,
      age: raw.age,
      gender: raw.gender as ExtractedVitals['gender'],
    };
  }

  computeCompleteness(questions: WebhookQuestion[]): number {
    if (!questions || questions.length === 0) return 0;
    const answered = questions.filter(
      (q) => q.value !== undefined && q.value !== null && String(q.value).trim() !== ''
    ).length;
    return Math.round((answered / questions.length) * 100);
  }
}

export class GenericQaSchemaAdapter implements IFormSchemaAdapter {
  readonly adapterKey = 'generic_qa_v1';
  readonly labelAr = 'محول الأسئلة العامة (سؤال وجواب)';
  readonly labelEn = 'Generic Q&A Adapter';

  extractSections(questions: WebhookQuestion[]): Record<string, unknown> {
    const qaItems: Record<string, unknown> = {};
    for (const q of questions) {
      if (q.value !== undefined && q.value !== null) {
        qaItems[q.name || q.id] = q.value;
      }
    }
    return { genericQA: qaItems };
  }

  extractVitals(questions: WebhookQuestion[]): ExtractedVitals {
    const vitals: ExtractedVitals = {
      heightCm: null,
      weightKg: null,
      age: null,
      gender: null,
    };

    for (const q of questions) {
      const lower = (q.name || '').toLowerCase();
      const val = q.value;
      if (val === undefined || val === null) continue;

      if (lower.includes('طول') || lower.includes('height')) {
        const num = parseFloat(String(val));
        if (!isNaN(num) && num > 40 && num < 250) vitals.heightCm = num;
      } else if (lower.includes('وزن') || lower.includes('weight')) {
        const num = parseFloat(String(val));
        if (!isNaN(num) && num > 20 && num < 300) vitals.weightKg = num;
      } else if (lower.includes('عمر') || lower.includes('سن') || lower.includes('age')) {
        const num = parseFloat(String(val));
        if (!isNaN(num) && num > 0 && num < 120) vitals.age = num;
      } else if (lower.includes('نوع') || lower.includes('جنس') || lower.includes('gender')) {
        const s = String(val).toLowerCase();
        if (s.includes('ذكر') || s.includes('male')) vitals.gender = 'Male';
        else if (s.includes('أنثى') || s.includes('female')) vitals.gender = 'Female';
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

export class InternalFormSchemaAdapter implements IFormSchemaAdapter {
  readonly adapterKey = 'internal_form_v1';
  readonly labelAr = 'محول نماذج نوتري شفت الداخلية';
  readonly labelEn = 'Nutrishift Internal Form Adapter';

  extractSections(questions: WebhookQuestion[]): Record<string, unknown> {
    const sections: Record<string, unknown> = {};
    for (const q of questions) {
      if (q.value !== undefined && q.value !== null) {
        sections[q.id || q.name] = q.value;
      }
    }
    return sections;
  }

  extractVitals(questions: WebhookQuestion[]): ExtractedVitals {
    const vitals: ExtractedVitals = {
      heightCm: null,
      weightKg: null,
      age: null,
      gender: null,
    };

    for (const q of questions) {
      const key = q.id || q.name;
      const val = q.value;
      if (val === undefined || val === null) continue;

      if (key === 'heightCm' || key === 'height') {
        const num = parseFloat(String(val));
        if (!isNaN(num)) vitals.heightCm = num;
      } else if (key === 'weightKg' || key === 'weight') {
        const num = parseFloat(String(val));
        if (!isNaN(num)) vitals.weightKg = num;
      } else if (key === 'age') {
        const num = parseFloat(String(val));
        if (!isNaN(num)) vitals.age = num;
      } else if (key === 'gender') {
        vitals.gender = val as ExtractedVitals['gender'];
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

export class FormSchemaAdapterRegistry implements IFormSchemaAdapterRegistry {
  private adapters = new Map<string, IFormSchemaAdapter>();

  constructor() {
    this.register(new FilloutEvu5SnvQzausAdapter());
    this.register(new GenericQaSchemaAdapter());
    this.register(new InternalFormSchemaAdapter());
    this.register(new FoodRecallSchemaAdapter());
    this.register(new GoogleFormsSchemaAdapter());
    this.register(new SymptomsComplaintSchemaAdapter());
  }

  register(adapter: IFormSchemaAdapter): void {
    this.adapters.set(adapter.adapterKey, adapter);
  }

  resolve(adapterKey: string): IFormSchemaAdapter {
    const adapter = this.adapters.get(adapterKey);
    if (!adapter) {
      const fallback = this.adapters.get('generic_qa_v1');
      if (fallback) return fallback;
      throw new Error(`FormSchemaAdapterRegistry: unknown adapter key "${adapterKey}" and no fallback`);
    }
    return adapter;
  }

  listAvailable(): Array<{ adapterKey: string; labelAr: string; labelEn: string }> {
    return Array.from(this.adapters.values()).map((a) => ({
      adapterKey: a.adapterKey,
      labelAr: a.labelAr,
      labelEn: a.labelEn,
    }));
  }
}

export const formSchemaAdapterRegistry = new FormSchemaAdapterRegistry();

// ─── Backward-Compatible Config Registry ────────────────────────────────────

export class UnknownFormConfigError extends Error {
  constructor(formId: string) {
    super(`No form configuration definition registered for formId: "${formId}"`);
    this.name = 'UnknownFormConfigError';
  }
}

const formRegistry: Record<string, FormConfigDefinition> = {
  [evu5SnvQzausConfig.formId]: evu5SnvQzausConfig,
};

/**
 * Retrieves a declarative FormConfigDefinition by formId.
 * Throws UnknownFormConfigError if not registered (Fails Loudly per Constitution I).
 */
export function getFormConfig(formId: string): FormConfigDefinition {
  const config = formRegistry[formId];
  if (!config) {
    throw new UnknownFormConfigError(formId);
  }
  return config;
}

/**
 * Checks if a given formId is currently registered.
 */
export function isFormRegistered(formId: string): boolean {
  return Boolean(formRegistry[formId]);
}
