import type {
  AssessmentVitals,
  InternalFormField,
  InternalFormSection,
  RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';
import type { UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';
import type { SymptomsComplaintSections } from '@/modules/assessments/domain/symptoms-complaint.types';

export interface SubmittedIdentityFallback {
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly patientEmail?: string | null;
}

export interface ResolveFieldValueOptions {
  readonly vitals?: AssessmentVitals | null;
  readonly submittedIdentity?: SubmittedIdentityFallback | null;
}

export interface ResolvedFieldResult {
  readonly value: unknown;
  readonly matchedQuestionName?: string;
  readonly matchedUnmappedId?: string;
}

const WRAPPER_SECTION_KEYS = ['internalAnswers', 'genericQA', 'generalQuestions'] as const;
const STRUCTURED_PAYLOAD_KEYS = new Set([
  'foodRecallAnalysis',
  'chiefComplaints',
  'rawSanitizationRepairs',
]);

/**
 * Normalizes ASCII and Unicode (Arabic) identifiers for resilient key matching.
 * Never strips non-Latin scripts to empty strings.
 */
export function normalizeUnicodeKey(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isPresentValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function readFromRecord(record: Record<string, unknown>, fieldId: string): unknown {
  if (isPresentValue(record[fieldId])) {
    return record[fieldId];
  }

  const normField = normalizeUnicodeKey(fieldId);
  if (!normField) return undefined;

  for (const [key, value] of Object.entries(record)) {
    if (normalizeUnicodeKey(key) === normField && isPresentValue(value)) {
      return value;
    }
  }
  return undefined;
}

function findSectionObject(
  sectionsData: Record<string, unknown>,
  sectionId: string
): Record<string, unknown> | null {
  const direct = sectionsData[sectionId];
  if (isPlainRecord(direct)) return direct;

  const normSection = normalizeUnicodeKey(sectionId);
  if (!normSection) return null;

  for (const [key, value] of Object.entries(sectionsData)) {
    if (normalizeUnicodeKey(key) === normSection && isPlainRecord(value)) {
      return value;
    }
  }
  return null;
}

function resolveFromWrappersAndSections(
  sectionsData: Record<string, unknown>,
  fieldId: string
): unknown {
  const directTop = sectionsData[fieldId];
  if (!isPlainRecord(directTop) && isPresentValue(directTop)) {
    return directTop;
  }

  for (const wrapperKey of WRAPPER_SECTION_KEYS) {
    const wrapper = sectionsData[wrapperKey];
    if (isPlainRecord(wrapper)) {
      const val = readFromRecord(wrapper, fieldId);
      if (isPresentValue(val)) return val;
    }
  }

  for (const [key, value] of Object.entries(sectionsData)) {
    if (STRUCTURED_PAYLOAD_KEYS.has(key) || !isPlainRecord(value)) continue;
    const val = readFromRecord(value, fieldId);
    if (isPresentValue(val)) return val;
  }
  return undefined;
}

function resolveFromVitalsAndIdentity(
  field: InternalFormField,
  options?: ResolveFieldValueOptions
): unknown {
  const vitals = options?.vitals;
  const identity = options?.submittedIdentity;
  const source = field.prefillSource;
  const normId = normalizeUnicodeKey(field.id);

  if (source === 'weightKg' || normId === 'currentweightkg' || normId === 'weightkg' || normId === 'weight') {
    return isPresentValue(vitals?.weightKg) ? vitals?.weightKg : undefined;
  }
  if (source === 'heightCm' || normId === 'currentheightcm' || normId === 'heightcm' || normId === 'height') {
    return isPresentValue(vitals?.heightCm) ? vitals?.heightCm : undefined;
  }
  if (source === 'bmi' || normId === 'bmi') {
    return isPresentValue(vitals?.bmi) ? vitals?.bmi : undefined;
  }
  if (source === 'age' || normId === 'age') {
    return isPresentValue(vitals?.age) ? vitals?.age : undefined;
  }
  if (source === 'gender' || normId === 'gender') {
    return isPresentValue(vitals?.gender) ? vitals?.gender : undefined;
  }
  if (source === 'patientName' || normId === 'fullname' || normId === 'name') {
    return isPresentValue(identity?.patientName) ? identity?.patientName : undefined;
  }
  if (source === 'patientPhone' || normId === 'phone') {
    return isPresentValue(identity?.patientPhone) ? identity?.patientPhone : undefined;
  }
  if (source === 'patientEmail' || normId === 'email') {
    return isPresentValue(identity?.patientEmail) ? identity?.patientEmail : undefined;
  }
  return undefined;
}

function resolveFoodRecallField(
  sectionsData: Record<string, unknown>,
  sectionId: string,
  fieldId: string
): unknown {
  const foodRecall = sectionsData.foodRecallAnalysis as UnifiedFoodRecallAnalysis | undefined;
  if (!foodRecall?.recallDays || !sectionId.includes('day_')) return undefined;

  const match = sectionId.match(/day_(\d+)/i);
  const dayIndex = match ? parseInt(match[1], 10) : 1;
  const dayRecall = foodRecall.recallDays.find((d) => d.dayIndex === dayIndex);
  if (!dayRecall?.meals) return undefined;

  const targetSlot = fieldId.toLowerCase().includes('snack') ? 'snack_1' : fieldId.toLowerCase();
  const meal = dayRecall.meals.find(
    (m) => m.mealSlot === targetSlot || m.mealSlot.includes(targetSlot)
  );
  if (!meal?.items || meal.items.length === 0) return undefined;

  return meal.items.map((it) => it.rawText || it.nameAr || it.nameEn).join('، ');
}

function resolveChiefComplaintField(
  sectionsData: Record<string, unknown>,
  fieldId: string
): unknown {
  const chiefComplaints = sectionsData.chiefComplaints as SymptomsComplaintSections['chiefComplaints'] | undefined;
  if (!chiefComplaints) return undefined;

  if (fieldId === 'patientGeneralRemarks') {
    return isPresentValue(chiefComplaints.patientGeneralRemarks)
      ? chiefComplaints.patientGeneralRemarks
      : undefined;
  }

  if (
    !chiefComplaints.items ||
    (!fieldId.startsWith('symptom') && !fieldId.startsWith('severity') && !fieldId.startsWith('duration'))
  ) {
    return undefined;
  }

  const orderMatch = fieldId.match(/\d+$/);
  const order = orderMatch ? parseInt(orderMatch[0], 10) : 1;
  const item = chiefComplaints.items.find((it) => it.order === order);
  if (!item) return undefined;

  if (fieldId.startsWith('symptom')) return item.symptom;
  if (fieldId.startsWith('severity')) return item.severity;
  if (fieldId.startsWith('duration')) return item.duration;
  return undefined;
}

function matchesRecallDaySlot(qNameNorm: string, fieldId: string): boolean {
  const idLower = fieldId.toLowerCase();
  const hasSpecificMealKeyword =
    qNameNorm.includes('افطار') ||
    qNameNorm.includes('فطار') ||
    qNameNorm.includes('breakfast') ||
    qNameNorm.includes('غداء') ||
    qNameNorm.includes('lunch') ||
    qNameNorm.includes('عشاء') ||
    qNameNorm.includes('dinner') ||
    qNameNorm.includes('سناك') ||
    qNameNorm.includes('snack');

  if (!hasSpecificMealKeyword) {
    // Whole-day summary response only binds to the primary breakfast slot so it is not duplicated 4x.
    return idLower === 'breakfast';
  }
  if (idLower === 'breakfast') return qNameNorm.includes('افطار') || qNameNorm.includes('فطار') || qNameNorm.includes('breakfast');
  if (idLower === 'lunch') return qNameNorm.includes('غداء') || qNameNorm.includes('lunch');
  if (idLower === 'dinner') return qNameNorm.includes('عشاء') || qNameNorm.includes('dinner');
  if (idLower.includes('snack')) return qNameNorm.includes('سناك') || qNameNorm.includes('snack');
  return false;
}

function resolveFromUnmappedQuestions(
  field: InternalFormField,
  sectionId: string,
  rawUnmappedQuestions?: readonly RawUnmappedQuestion[]
): RawUnmappedQuestion | undefined {
  if (!rawUnmappedQuestions || rawUnmappedQuestions.length === 0) return undefined;

  const normFieldId = normalizeUnicodeKey(field.id);
  const candidateLabels = [
    field.labelAr,
    field.labelEn,
    field.originalQuestionAr,
    field.originalQuestionEn,
  ]
    .map((l) => (l ? normalizeUnicodeKey(l) : ''))
    .filter((l) => l.length > 0);

  const matchedQ = rawUnmappedQuestions.find((q) => {
    const qIdNorm = normalizeUnicodeKey(q.id || '');
    const qNameNorm = normalizeUnicodeKey(q.name || '');
    if (normFieldId && qIdNorm === normFieldId) return true;
    return qNameNorm.length > 0 && candidateLabels.includes(qNameNorm);
  });

  if (matchedQ && isPresentValue(matchedQ.value)) {
    return matchedQ;
  }

  if (sectionId.includes('day_1') || sectionId.includes('day_2') || sectionId.includes('day_3')) {
    const dayArabic = sectionId.includes('day_1') ? 'الاول' : sectionId.includes('day_2') ? 'الثاني' : 'الثالث';
    const dayQ = rawUnmappedQuestions.find((q) => {
      const norm = normalizeUnicodeKey(q.name || '');
      return norm.includes('يوم') && norm.includes(dayArabic) && matchesRecallDaySlot(norm, field.id);
    });
    if (dayQ && isPresentValue(dayQ.value)) {
      return dayQ;
    }
  }

  return undefined;
}

/**
 * Resolves a field's value and optional matched unmapped question metadata.
 */
export function resolveFieldValueWithMeta(
  field: InternalFormField,
  sectionId: string,
  sectionsData: Record<string, unknown>,
  rawUnmappedQuestions?: readonly RawUnmappedQuestion[],
  options?: ResolveFieldValueOptions
): ResolvedFieldResult {
  const sectionObj = findSectionObject(sectionsData, sectionId);
  if (sectionObj) {
    const val = readFromRecord(sectionObj, field.id);
    if (isPresentValue(val)) return { value: val };
  }

  const fromSections = resolveFromWrappersAndSections(sectionsData, field.id);
  if (isPresentValue(fromSections)) return { value: fromSections };

  const fromVitalsOrIdentity = resolveFromVitalsAndIdentity(field, options);
  if (isPresentValue(fromVitalsOrIdentity)) return { value: fromVitalsOrIdentity };

  const fromFoodRecall = resolveFoodRecallField(sectionsData, sectionId, field.id);
  if (isPresentValue(fromFoodRecall)) return { value: fromFoodRecall };

  const fromComplaints = resolveChiefComplaintField(sectionsData, field.id);
  if (isPresentValue(fromComplaints)) return { value: fromComplaints };

  const fromUnmapped = resolveFromUnmappedQuestions(field, sectionId, rawUnmappedQuestions);
  if (fromUnmapped && isPresentValue(fromUnmapped.value)) {
    return {
      value: fromUnmapped.value,
      matchedQuestionName: fromUnmapped.name,
      matchedUnmappedId: fromUnmapped.id,
    };
  }

  return { value: null };
}

/**
 * Resolves a field's submitted value from sections, wrappers, vitals, clinical payloads, or unmapped questions.
 */
export function resolveFieldValue(
  field: InternalFormField,
  sectionId: string,
  sectionsData: Record<string, unknown>,
  rawUnmappedQuestions?: readonly RawUnmappedQuestion[],
  options?: ResolveFieldValueOptions
): unknown {
  return resolveFieldValueWithMeta(field, sectionId, sectionsData, rawUnmappedQuestions, options).value;
}

/**
 * Excludes rawUnmappedQuestions items that were resolved into structured schema fields.
 */
export function filterRemainingUnmappedQuestions(
  sections: readonly InternalFormSection[],
  sectionsData: Record<string, unknown>,
  rawUnmappedQuestions: readonly RawUnmappedQuestion[],
  options?: ResolveFieldValueOptions
): RawUnmappedQuestion[] {
  if (!rawUnmappedQuestions || rawUnmappedQuestions.length === 0) return [];
  if (!sections || sections.length === 0) return [...rawUnmappedQuestions];

  const matchedIds = new Set<string>();
  for (const section of sections) {
    for (const field of section.fields) {
      const res = resolveFieldValueWithMeta(
        field,
        section.id,
        sectionsData,
        rawUnmappedQuestions,
        options
      );
      if (res.matchedUnmappedId) {
        matchedIds.add(res.matchedUnmappedId);
      }
    }
  }

  return rawUnmappedQuestions.filter((q) => !matchedIds.has(q.id));
}
