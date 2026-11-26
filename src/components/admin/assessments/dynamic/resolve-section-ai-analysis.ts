import { evaluateClinicalActions, filterActionsForSection } from '@/modules/clinical-actions/application/evaluate-clinical-actions.service';
import { BASELINE_CLINICAL_ACTION_RULES } from '@/config/clinical-actions';
import type { PatientClinicalProfile } from '@/config/clinical-profile';
import type {
  ClinicalActionRule,
  MedicalDossierSectionKey,
  ProposedClinicalAction,
} from '@/modules/clinical-actions/domain/clinical-action.types';
import {
  AssessmentAiMetaSchema,
  DoctorSectionNoteEntrySchema,
  SectionAiAnalysisEntrySchema,
  type AssessmentAiMeta,
  type AssessmentVitals,
  type DoctorSectionNoteEntry,
  type InternalFormField,
  type SectionAiAnalysisEntry,
} from '@/modules/assessments/domain/assessment.types';
import type { UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';
import { normalizeUnicodeKey } from './resolve-field-value';

const AFFIRMATIVE_VALUES = new Set(['yes', 'true', '1', 'نعم', 'أجل', 'نعم يومياً']);
const NEGATIVE_VALUES = new Set(['no', 'false', '0', 'لا', 'لا يوجد']);

function toBooleanFlag(val: unknown): 'yes' | 'no' | 'unknown' {
  if (typeof val === 'boolean') return val ? 'yes' : 'no';
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (AFFIRMATIVE_VALUES.has(trimmed)) return 'yes';
    if (NEGATIVE_VALUES.has(trimmed)) return 'no';
  }
  return 'unknown';
}

function findSectionObject(
  allSectionsData: Record<string, unknown>,
  candidates: readonly string[]
): Record<string, unknown> {
  const normCandidates = candidates.map((c) => normalizeUnicodeKey(c));
  for (const [k, v] of Object.entries(allSectionsData)) {
    if (normCandidates.includes(normalizeUnicodeKey(k)) && v && typeof v === 'object' && !Array.isArray(v)) {
      return v as Record<string, unknown>;
    }
  }
  return {};
}

function mapAssessmentSectionToDossierKey(sectionId: string): MedicalDossierSectionKey | null {
  const norm = normalizeUnicodeKey(sectionId);
  if (norm === 'eatingbehavior' || norm === 'lifestylesection') return 'eatingBehavior';
  if (norm === 'foodpreferences' || norm === 'dietarypreferences') return 'dietaryPreferences';
  if (norm === 'weighthistory' || norm === 'obesityactivity' || norm === 'vitalssection') return 'weightHistory';
  if (norm === 'lifestyleactivity') return 'lifestyleActivity';
  if (norm === 'familyhistory') return 'familyHistory';
  if (norm === 'medicalhistory' || norm === 'chiefcomplaints') return 'clinical';
  return null;
}

function buildRuleProfileSnapshot(
  allSectionsData: Record<string, unknown>,
  vitals?: AssessmentVitals | null
): PatientClinicalProfile {
  const personal = findSectionObject(allSectionsData, ['personalHistory', 'personal_history']);
  const eating = findSectionObject(allSectionsData, ['eatingBehavior', 'eating_behavior']);
  const dietary = findSectionObject(allSectionsData, ['foodPreferences', 'food_preferences', 'dietaryPreferences']);
  const weight = findSectionObject(allSectionsData, ['weightHistory', 'weight_history']);
  const lifestyle = findSectionObject(allSectionsData, ['lifestyleActivity', 'lifestyle_activity']);
  const medical = findSectionObject(allSectionsData, ['medicalHistory', 'medical_history']);
  const family = findSectionObject(allSectionsData, ['familyHistory', 'family_history']);

  const normalizedEarlyHunger = toBooleanFlag(eating.earlyHunger);
  const allergiesText =
    toBooleanFlag(medical.allergiesSummary) === 'no'
      ? null
      : (medical.allergiesSummary as string | undefined) ?? vitals?.allergiesNotes ?? null;

  return {
    patientId: String(personal.code ?? 'ASSESSMENT-PREVIEW'),
    patientName: String(personal.fullName ?? 'Patient'),
    clinicalConditionTags: Array.isArray(medical.chronicDiseases)
      ? medical.chronicDiseases.map(String)
      : [],
    latestVitals: vitals?.bmi || vitals?.weightKg ? { weightKg: vitals?.weightKg ?? undefined, bmi: vitals?.bmi ?? undefined } : undefined,
    medicalHistory: Array.isArray(medical.chronicDiseases)
      ? medical.chronicDiseases.join(', ')
      : (medical.chronicDiseases as string | undefined) ?? null,
    medications: toBooleanFlag(medical.takingMedications) === 'no' ? null : (medical.medicationsList as string | undefined) ?? null,
    allergies: allergiesText,
    surgicalHistory: (medical.surgeryDetails as string | undefined) ?? null,
    tobaccoCurrentUse: (lifestyle.smokingStatus as string | undefined) ?? null,
    occupation: (lifestyle.workNature as string | undefined) ?? null,
    earlyHungerFlag: normalizedEarlyHunger === 'yes',
    eatingBehavior: {
      ...(eating as PatientClinicalProfile['eatingBehavior']),
      earlyHunger: normalizedEarlyHunger,
    },
    dietaryPreferences: dietary as PatientClinicalProfile['dietaryPreferences'],
    weightHistory: weight as PatientClinicalProfile['weightHistory'],
    lifestyleActivity: lifestyle as PatientClinicalProfile['lifestyleActivity'],
    familyHistory: family as PatientClinicalProfile['familyHistory'],
    extraFields: {},
  };
}

function buildRecallDayFallbackAnalysis(
  sectionId: string,
  allSectionsData: Record<string, unknown>
): SectionAiAnalysisEntry | null {
  const recall = allSectionsData.foodRecallAnalysis as UnifiedFoodRecallAnalysis | undefined;
  if (!recall || !Array.isArray(recall.recallDays)) return null;

  const match = normalizeUnicodeKey(sectionId).match(/^day([1-3])recall$/);
  if (!match) return null;

  const dayNum = Number(match[1]);
  const day = recall.recallDays.find((d) => d.dayIndex === dayNum);
  if (!day) return null;

  const defects = recall.clinicalAssessment?.identifiedNutritionalDefects ?? [];
  const fixes = recall.clinicalAssessment?.proposedNutritionalFixes ?? [];

  return {
    sectionId,
    summaryAr: day.isRecorded
      ? `${Math.round(day.dailyTotals.caloriesKcal)} سعرة • بروتين ${day.dailyTotals.proteinG} جم • كربوهيدرات ${day.dailyTotals.carbsG} جم • دهون ${day.dailyTotals.fatG} جم`
      : undefined,
    riskLevel: defects.some((d) => d.severity === 'high')
      ? 'high'
      : defects.length > 0
      ? 'moderate'
      : 'low',
    pros: [],
    cons: [],
    suggestedActions: [],
    highlights: dayNum === 1 ? defects.map((d) => `${d.issue}: ${d.evidenceFromLog}`) : [],
    recommendations: dayNum === 1 ? fixes.map((f) => `${f.targetMealOrHabit}: ${f.recommendedSwap}`) : [],
    matchedFields: day.meals
      .filter((m) => m.status === 'consumed')
      .map((m) => ({
        fieldId: m.mealSlot.startsWith('snack') ? 'snacks' : m.mealSlot,
        originalQuestion: m.mealLabelAr,
        valueSummary: `${Math.round(m.mealTotals.caloriesKcal)} kcal`,
        findingAr: m.items.map((it) => it.nameAr || it.rawText).slice(0, 3).join(' + '),
        severity: 'advisory' as const,
      })),
  };
}

export interface ResolvedSectionAiViewModel {
  readonly storedAnalysis: SectionAiAnalysisEntry | null;
  readonly ruleActions: readonly ProposedClinicalAction[];
  readonly fieldLabelMap: Readonly<Record<string, { labelAr: string; labelEn: string }>>;
}

export function resolveSectionAiAnalysis(
  sectionId: string,
  fields: readonly InternalFormField[],
  allSectionsData: Record<string, unknown>,
  vitals?: AssessmentVitals | null
): ResolvedSectionAiViewModel {
  const normId = normalizeUnicodeKey(sectionId);
  const rawMap = allSectionsData.sectionAiAnalysis;
  let storedAnalysis: SectionAiAnalysisEntry | null = null;

  if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
    for (const [k, entry] of Object.entries(rawMap as Record<string, unknown>)) {
      if (normalizeUnicodeKey(k) === normId) {
        const parsed = SectionAiAnalysisEntrySchema.safeParse({ sectionId, ...(entry as object) });
        if (parsed.success) {
          storedAnalysis = parsed.data;
          break;
        }
      }
    }
  }

  if (!storedAnalysis) {
    storedAnalysis = buildRecallDayFallbackAnalysis(sectionId, allSectionsData);
  }

  const dossierKey = mapAssessmentSectionToDossierKey(sectionId);
  let ruleActions: ProposedClinicalAction[] = [];
  if (dossierKey) {
    const profileSnapshot = buildRuleProfileSnapshot(allSectionsData, vitals);
    const evaluated = evaluateClinicalActions(
      profileSnapshot,
      BASELINE_CLINICAL_ACTION_RULES as unknown as ClinicalActionRule[]
    );
    ruleActions = filterActionsForSection(evaluated, dossierKey);
  }

  const fieldLabelMap: Record<string, { labelAr: string; labelEn: string }> = {};
  for (const field of fields) {
    fieldLabelMap[field.id] = { labelAr: field.labelAr, labelEn: field.labelEn };
  }

  return { storedAnalysis, ruleActions, fieldLabelMap };
}

export function extractDoctorSectionNote(
  sectionId: string,
  allSectionsData: Record<string, unknown>
): DoctorSectionNoteEntry | null {
  const notesMap = allSectionsData.doctorSectionNotes;
  if (!notesMap || typeof notesMap !== 'object' || Array.isArray(notesMap)) return null;

  const normId = normalizeUnicodeKey(sectionId);
  for (const [k, raw] of Object.entries(notesMap as Record<string, unknown>)) {
    if (normalizeUnicodeKey(k) === normId) {
      const parsed = DoctorSectionNoteEntrySchema.safeParse(raw);
      if (parsed.success) return parsed.data;
    }
  }
  return null;
}

export function extractAssessmentAiMeta(
  allSectionsData: Record<string, unknown>
): AssessmentAiMeta | null {
  const rawMeta = allSectionsData.aiAnalysisMeta;
  if (!rawMeta || typeof rawMeta !== 'object' || Array.isArray(rawMeta)) return null;
  const parsed = AssessmentAiMetaSchema.safeParse(rawMeta);
  return parsed.success ? parsed.data : null;
}
