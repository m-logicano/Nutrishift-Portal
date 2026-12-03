import type {
  AssessmentVitals,
  ClinicalFlags,
  RawUnmappedQuestion,
} from './assessment.types';
import { getFormConfig, isFormRegistered } from '@/config/forms/registry';

export interface RawQuestionAnswer {
  id: string;
  name: string;
  type: string;
  value: unknown;
}

export interface AssessmentAnalysisResult {
  vitals: AssessmentVitals;
  clinicalFlags: ClinicalFlags;
  rawUnmappedQuestions: RawUnmappedQuestion[];
}

function hasAnswerValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

export function extractAssessmentAnalysis(
  formId: string,
  questions: RawQuestionAnswer[]
): AssessmentAnalysisResult {
  const vitals = extractAssessmentVitals(formId, questions);

  if (!isFormRegistered(formId)) {
    return {
      vitals,
      clinicalFlags: {
        hasChronicDiseases: vitals.hasChronicDiseases,
        hasMedications: vitals.hasMedications,
        hasAllergies: vitals.hasAllergies,
        isPregnantOrLactating: vitals.isPregnantOrLactating,
      },
      rawUnmappedQuestions: questions.filter((q) => hasAnswerValue(q.value)),
    };
  }

  const config = getFormConfig(formId);
  const mappedIds = new Set<string>();
  const mappedKeys = new Set<string>();
  const nameKeywords: string[] = [];

  for (const rule of config.mappings) {
    mappedIds.add(rule.widgetId);
    mappedKeys.add(rule.fieldKey);
  }
  for (const vitalRule of config.vitals) {
    for (const wId of vitalRule.widgetIds) {
      mappedIds.add(wId);
    }
    nameKeywords.push(...vitalRule.nameKeywords.map((kw) => kw.toLowerCase()));
  }
  for (const flagRule of config.clinicalFlags) {
    for (const wId of flagRule.widgetIds) {
      mappedIds.add(wId);
    }
  }
  if (config.omittedWidgetIds) {
    for (const wId of config.omittedWidgetIds) {
      mappedIds.add(wId);
    }
  }

  const rawUnmappedQuestions = questions.filter((q) => {
    if (!hasAnswerValue(q.value)) return false;
    const cleanName = q.name.trim();
    if (mappedIds.has(q.id) || mappedKeys.has(q.id) || mappedKeys.has(cleanName)) {
      return false;
    }
    const lowerName = cleanName.toLowerCase();
    return !nameKeywords.some((kw) => lowerName.includes(kw));
  });

  const qById = new Map(questions.map((q) => [q.id, q.value]));
  const readNote = (widgetId: string): string | undefined => {
    const val = qById.get(widgetId);
    if (!hasAnswerValue(val)) return undefined;
    return String(val).trim();
  };

  const clinicalFlags: ClinicalFlags = {
    hasChronicDiseases: vitals.hasChronicDiseases,
    chronicDiseasesNotes: readNote('fam_disease_nature'),
    hasMedications: vitals.hasMedications,
    medicationsNotes: readNote('cCaFSQEphjXGQyd25wHcek') ?? readNote('meds_list_widget'),
    hasAllergies: vitals.hasAllergies,
    allergiesNotes: readNote('xh4SLhPt7gTa3T4FZL3STc') ?? readNote('allergies_list_widget'),
    isPregnantOrLactating: vitals.isPregnantOrLactating,
  };

  return {
    vitals,
    clinicalFlags,
    rawUnmappedQuestions,
  };
}

export function extractAssessmentVitals(
  formId: string,
  questions: RawQuestionAnswer[]
): AssessmentVitals {
  const vitals: AssessmentVitals = {
    weightKg: null,
    heightCm: null,
    bmi: null,
    age: null,
    gender: null,
    hasChronicDiseases: false,
    hasMedications: false,
    hasAllergies: false,
    isPregnantOrLactating: false,
  };

  if (!isFormRegistered(formId)) {
    return vitals;
  }

  const config = getFormConfig(formId);
  const qMap = new Map<string, unknown>();
  for (const q of questions) {
    qMap.set(q.id, q.value);
    qMap.set(q.name.trim(), q.value);
  }

  // Extract quantitative vitals
  for (const rule of config.vitals) {
    let rawVal: unknown = undefined;
    for (const wId of rule.widgetIds) {
      if (qMap.has(wId)) {
        rawVal = qMap.get(wId);
        break;
      }
    }

    if (rawVal === undefined) {
      for (const kw of rule.nameKeywords) {
        for (const [k, v] of qMap.entries()) {
          if (k.toLowerCase().includes(kw.toLowerCase())) {
            rawVal = v;
            break;
          }
        }
        if (rawVal !== undefined) break;
      }
    }

    if (rawVal !== undefined && rawVal !== null) {
      if (rule.vital === 'weightKg' || rule.vital === 'heightCm' || rule.vital === 'age') {
        const num = typeof rawVal === 'number' ? rawVal : parseFloat(String(rawVal));
        if (!isNaN(num)) {
          if (rule.min && num < rule.min) continue;
          if (rule.max && num > rule.max) continue;
          if (rule.vital === 'weightKg') vitals.weightKg = num;
          if (rule.vital === 'heightCm') vitals.heightCm = num;
          if (rule.vital === 'age') vitals.age = Math.round(num);
        }
      } else if (rule.vital === 'gender') {
        const str = String(rawVal).toLowerCase();
        if (str.includes('ذكر') || str.includes('male') || str === 'm') {
          vitals.gender = 'Male';
        } else if (str.includes('أنثى') || str.includes('female') || str === 'f') {
          vitals.gender = 'Female';
        }
      }
    }
  }

  // Calculate BMI if weight and height exist
  if (vitals.weightKg && vitals.heightCm) {
    const heightM = vitals.heightCm / 100;
    const bmiVal = vitals.weightKg / (heightM * heightM);
    vitals.bmi = Math.round(bmiVal * 10) / 10;
  }

  // Extract Clinical Flags
  for (const flagRule of config.clinicalFlags) {
    for (const wId of flagRule.widgetIds) {
      if (qMap.has(wId)) {
        const valStr = String(qMap.get(wId)).toLowerCase();
        const matches = flagRule.triggerValues.some((trigger) => valStr.includes(trigger.toLowerCase()));
        if (matches) {
          if (flagRule.flag === 'hasChronicDiseases') vitals.hasChronicDiseases = true;
          if (flagRule.flag === 'hasMedications') vitals.hasMedications = true;
          if (flagRule.flag === 'hasAllergies') vitals.hasAllergies = true;
          if (flagRule.flag === 'isPregnantOrLactating') vitals.isPregnantOrLactating = true;
        }
      }
    }
  }

  return vitals;
}
