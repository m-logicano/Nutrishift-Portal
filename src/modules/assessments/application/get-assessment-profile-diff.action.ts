import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import { getPatientClinicalProfile } from '@/modules/patients/application/get-patient-clinical-profile.service';
import type { IAssessmentLedgerRepository } from './ports/assessment.ports';

export interface ProfileFieldDiffItem {
  fieldKey: string;
  labelAr: string;
  labelEn: string;
  currentValue: unknown;
  proposedValue: unknown;
  hasChanged: boolean;
  section: string;
}

export interface AssessmentProfileDiffPreview {
  assessmentId: string;
  patientId: string;
  patientName: string;
  currentVersion: number;
  diffs: ProfileFieldDiffItem[];
  totalChangedFields: number;
}

export async function getAssessmentProfileDiffAction(
  assessmentId: string,
  deps: { ledgerRepo?: IAssessmentLedgerRepository } = {}
): Promise<AssessmentProfileDiffPreview> {
  const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
  const assessment = await ledgerRepo.findById(assessmentId);
  if (!assessment) {
    throw new Error(`Assessment ${assessmentId} not found`);
  }
  if (!assessment.patientId) {
    throw new Error(`Assessment ${assessmentId} has no resolved patient ID`);
  }

  const profile = await getPatientClinicalProfile(assessment.patientId);
  if (!profile) {
    throw new Error(`Patient clinical profile not found for ID: ${assessment.patientId}`);
  }

  const sections = (assessment.sections || {}) as Record<string, Record<string, unknown>>;
  const eating = (sections.eatingBehavior || {}) as Record<string, unknown>;
  const dietary = (sections.foodPreferences || {}) as Record<string, unknown>;
  const weight = (sections.weightHistory || {}) as Record<string, unknown>;
  const lifestyle = (sections.lifestyleActivity || {}) as Record<string, unknown>;
  const medical = (sections.medicalHistory || {}) as Record<string, unknown>;
  const family = (sections.familyHistory || {}) as Record<string, unknown>;

  const diffs: ProfileFieldDiffItem[] = [];

  const addDiff = (
    fieldKey: string,
    labelAr: string,
    labelEn: string,
    section: string,
    currentVal: unknown,
    proposedVal: unknown
  ) => {
    // Check if proposed is provided
    if (proposedVal === undefined || proposedVal === null || proposedVal === '') return;

    let hasChanged = false;
    if (Array.isArray(proposedVal) && Array.isArray(currentVal)) {
      hasChanged = JSON.stringify(proposedVal.slice().sort()) !== JSON.stringify(currentVal.slice().sort());
    } else {
      hasChanged = String(currentVal ?? '').trim() !== String(proposedVal ?? '').trim();
    }

    diffs.push({
      fieldKey,
      labelAr,
      labelEn,
      section,
      currentValue: currentVal ?? null,
      proposedValue: proposedVal,
      hasChanged,
    });
  };

  // 1. Standard EHR Medical History
  const proposedDiseases = Array.isArray(medical.chronicDiseases)
    ? (medical.chronicDiseases as string[]).join(', ')
    : medical.chronicDiseases;
  addDiff('medicalHistory', 'الأمراض المزمنة', 'Medical History / Chronic Diseases', 'medical', profile.medicalHistory, proposedDiseases);
  addDiff('medications', 'الأدوية الحالية', 'Active Medications', 'medical', profile.medications, medical.medicationsList);
  addDiff('allergies', 'الحساسية المسجلة', 'Known Allergies', 'medical', profile.allergies, medical.allergiesSummary);
  addDiff('surgicalHistory', 'العمليات الجراحية', 'Surgical History', 'medical', profile.surgicalHistory, medical.surgeryDetails);
  addDiff('tobaccoCurrentUse', 'التدخين', 'Tobacco Use', 'lifestyle', profile.tobaccoCurrentUse, lifestyle.smokingStatus);

  // 2. Eating Behavior
  const proposedEarlyHunger = eating.earlyHunger === 'yes' ? true : eating.earlyHunger === 'no' ? false : undefined;
  if (proposedEarlyHunger !== undefined) {
    addDiff('earlyHungerFlag', 'الجوع المبكر (< ساعتين)', 'Early Hunger (< 2h)', 'eatingBehavior', profile.earlyHungerFlag, proposedEarlyHunger);
  }
  addDiff('emotionalEating', 'الأكل العاطفي', 'Emotional Eating', 'eatingBehavior', profile.eatingBehavior.emotionalEating, eating.emotionalEating);
  addDiff('mealsPerDay', 'عدد الوجبات اليومية', 'Meals per Day', 'eatingBehavior', profile.eatingBehavior.mealsPerDay, eating.mealsPerDay);
  addDiff('waterLitersPerDay', 'استهلاك المياه (لتر)', 'Water Liters / Day', 'eatingBehavior', profile.eatingBehavior.waterLitersPerDay, eating.waterLitersPerDay);
  addDiff('sweetsOrSavory', 'الميل للسكريات/الموالح', 'Sweets vs Savory Bias', 'eatingBehavior', profile.eatingBehavior.sweetsOrSavory, eating.sweetsOrSavory);

  // 3. Dietary Preferences
  addDiff('breadlessMealsFeasible', 'وجبات بدون خبز', 'Feasible Breadless Meals', 'dietaryPreferences', profile.dietaryPreferences.breadlessMealsFeasible, dietary.breadlessMealsFeasible);

  // 4. Weight History
  addDiff('childhoodWeightTrend', 'الوزن في الطفولة', 'Childhood Weight Trend', 'weightHistory', profile.weightHistory.childhoodWeightTrend, weight.childhoodWeightTrend);
  addDiff('highestWeightKg', 'أعلى وزن للبالغين', 'Highest Adult Weight (kg)', 'weightHistory', profile.weightHistory.highestWeightKg, weight.highestWeightKg);
  addDiff('previousDietMethod', 'طريقة الدايت السابقة', 'Previous Diet Method', 'weightHistory', profile.weightHistory.previousDietMethod, weight.previousDietMethod);

  // 5. Lifestyle & Activity
  addDiff('exercisesRegularly', 'ممارسة الرياضة', 'Exercises Regularly', 'lifestyleActivity', profile.lifestyleActivity.exercisesRegularly, lifestyle.exercisesRegularly ? true : false);
  addDiff('dailyActivityLevel', 'مستوى النشاط اليومي', 'Daily Activity Level', 'lifestyleActivity', profile.lifestyleActivity.dailyActivityLevel, lifestyle.dailyActivityLevel);
  addDiff('workNature', 'طبيعة العمل', 'Work Nature', 'lifestyleActivity', profile.lifestyleActivity.workNature, lifestyle.workNature);

  // 6. Family History
  addDiff('familyHasChronicDiseases', 'أمراض العائلة المزمنة', 'Family Chronic Diseases', 'familyHistory', profile.familyHistory.familyHasChronicDiseases, family.familyHasChronicDiseases ? true : false);
  addDiff('familyWeightTrend', 'طبيعة أوزان العائلة', 'Family Weight Trend', 'familyHistory', profile.familyHistory.familyWeightTrend, family.familyWeightTrend);

  const totalChangedFields = diffs.filter((d) => d.hasChanged).length;

  return {
    assessmentId: assessment.id,
    patientId: assessment.patientId,
    patientName: profile.patientName,
    currentVersion: assessment.version,
    diffs,
    totalChangedFields,
  };
}
