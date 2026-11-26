import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import type { IAssessmentLedgerRepository } from './ports/assessment.ports';

export interface ApproveAndSyncAssessmentInput {
  assessmentId: string;
  patientId: string;
  expectedVersion: number;
  reviewedBy: string;
  staffNotes?: string;
  overrideFields?: Record<string, unknown>;
}

export interface ApproveAndSyncAssessmentResult {
  success: boolean;
  assessmentId: string;
  patientId: string;
  syncedFieldsCount: number;
  error?: string;
}

export async function approveAndSyncAssessmentAction(
  input: ApproveAndSyncAssessmentInput,
  deps: {
    ledgerRepo?: IAssessmentLedgerRepository;
    patientGateway?: ERPNextPatientGateway;
  } = {}
): Promise<ApproveAndSyncAssessmentResult> {
  const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
  const patientGateway = deps.patientGateway ?? new ERPNextPatientGateway();

  const assessment = await ledgerRepo.findById(input.assessmentId);
  if (!assessment) {
    throw new Error(`Assessment ${input.assessmentId} not found`);
  }

  const resolvedPatientId = input.patientId || assessment.patientId;
  if (!resolvedPatientId) {
    throw new Error(`Cannot approve assessment ${input.assessmentId} without a verified patientId`);
  }

  const sections = (assessment.sections || {}) as Record<string, Record<string, unknown>>;
  const eating = (sections.eatingBehavior || {}) as Record<string, unknown>;
  const dietary = (sections.foodPreferences || {}) as Record<string, unknown>;
  const weight = (sections.weightHistory || {}) as Record<string, unknown>;
  const lifestyle = (sections.lifestyleActivity || {}) as Record<string, unknown>;
  const medical = (sections.medicalHistory || {}) as Record<string, unknown>;
  const family = (sections.familyHistory || {}) as Record<string, unknown>;

  // Determine early hunger flag
  const earlyHungerFlag = eating.earlyHunger === 'yes' ? true : eating.earlyHunger === 'no' ? false : undefined;

  // Compile condition tags
  const tags: string[] = [];
  if (Array.isArray(medical.chronicDiseases)) {
    for (const d of medical.chronicDiseases) {
      if (typeof d === 'string' && d.trim()) tags.push(d.trim());
    }
  }

  // 1. Atomically update ERPNext Marley PatientDoc
  await patientGateway.updateClinicalProfile({
    patientId: resolvedPatientId,
    medicalHistory: Array.isArray(medical.chronicDiseases)
      ? (medical.chronicDiseases as string[]).join(', ')
      : typeof medical.chronicDiseases === 'string'
      ? medical.chronicDiseases
      : undefined,
    medications: typeof medical.medicationsList === 'string' ? medical.medicationsList : undefined,
    allergies: typeof medical.allergiesSummary === 'string' ? medical.allergiesSummary : undefined,
    surgicalHistory: typeof medical.surgeryDetails === 'string' ? medical.surgeryDetails : undefined,
    tobaccoCurrentUse: typeof lifestyle.smokingStatus === 'string' ? lifestyle.smokingStatus : undefined,
    occupation: typeof lifestyle.workNature === 'string' ? lifestyle.workNature : undefined,
    clinicalConditionTags: tags.length > 0 ? tags : undefined,
    earlyHungerFlag: earlyHungerFlag !== undefined ? earlyHungerFlag : undefined,
    targetWeightKg: typeof weight.targetWeightKg === 'number' ? weight.targetWeightKg : undefined,
    eatingBehavior: Object.keys(eating).length > 0 ? eating : undefined,
    dietaryPreferences: Object.keys(dietary).length > 0 ? dietary : undefined,
    weightHistory: Object.keys(weight).length > 0 ? weight : undefined,
    lifestyleActivity: Object.keys(lifestyle).length > 0 ? lifestyle : undefined,
    familyHistory: Object.keys(family).length > 0 ? family : undefined,
    extraFields: input.overrideFields,
  });

  // 2. Transition assessment status to Approved with optimistic locking
  await ledgerRepo.transitionStatusWithLock({
    id: assessment.id,
    expectedVersion: input.expectedVersion,
    nextStatus: 'Approved',
    patientId: resolvedPatientId,
    reviewedBy: input.reviewedBy,
    staffNotes: input.staffNotes ?? assessment.staffNotes ?? undefined,
  });

  const syncedFieldsCount =
    Object.keys(eating).length +
    Object.keys(dietary).length +
    Object.keys(weight).length +
    Object.keys(lifestyle).length +
    Object.keys(medical).length +
    Object.keys(family).length;

  return {
    success: true,
    assessmentId: assessment.id,
    patientId: resolvedPatientId,
    syncedFieldsCount,
  };
}
