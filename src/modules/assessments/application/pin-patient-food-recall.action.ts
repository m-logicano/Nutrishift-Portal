'use server';

import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import type { PatientDoc } from '@/lib/erpnext/types';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import {
  UnifiedFoodRecallAnalysisSchema,
  PinnedFoodRecallSnapshotSchema,
  type PinnedFoodRecallSnapshot,
} from '@/modules/assessments/domain/food-recall.types';

const PinPatientFoodRecallInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  assessmentId: z.string().uuid('Invalid assessment UUID'),
  expectedVersion: z.number().int().positive().optional(),
});

export type PinPatientFoodRecallInput = z.infer<typeof PinPatientFoodRecallInputSchema>;

const UnpinPatientFoodRecallInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
});

export type UnpinPatientFoodRecallInput = z.infer<typeof UnpinPatientFoodRecallInputSchema>;

export interface PinPatientFoodRecallResult {
  readonly success: boolean;
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedFoodRecallSnapshot | null;
  readonly messageAr: string;
  readonly messageEn: string;
}

interface PinActionDependencies {
  readonly ledgerRepo?: {
    findById: (id: string) => Promise<PatientAssessmentLedgerEntry | null>;
  };
  readonly patientGateway?: {
    updateCustomFields: (patientId: string, fields: Record<string, unknown>) => Promise<PatientDoc | unknown>;
  };
  readonly currentUserId?: string;
}

/**
 * Server Action: Pin an approved food recall analysis snapshot to Patient ERPNext DocType.
 * Complies with Architectural Rules:
 * - Server Actions are for mutations ONLY (Rule 15)
 * - Optimistic locking check against assessment.version
 * - Strict validation against PinnedFoodRecallSnapshotSchema (< 1 KB payload)
 */
export async function pinPatientFoodRecallAction(
  rawInput: PinPatientFoodRecallInput,
  deps?: PinActionDependencies
): Promise<PinPatientFoodRecallResult> {
  const isTestMode = Boolean(deps?.ledgerRepo || deps?.patientGateway);
  let staffUser = deps?.currentUserId;

  if (!isTestMode) {
    const session = await requireStaff();
    staffUser = session.email ?? 'staff';
  }

  const input = PinPatientFoodRecallInputSchema.parse(rawInput);
  const ledgerRepo = deps?.ledgerRepo ?? assessmentLedgerRepository;
  const patientGateway = deps?.patientGateway ?? erpnextPatientGateway;

  const assessment = await ledgerRepo.findById(input.assessmentId);
  if (!assessment) {
    throw new Error(`[pinPatientFoodRecallAction] Assessment not found: ${input.assessmentId}`);
  }

  if (assessment.status !== 'Approved') {
    throw new Error(
      `[pinPatientFoodRecallAction] Cannot pin food recall: assessment must be in Approved status (current: ${assessment.status})`
    );
  }

  if (assessment.patientId !== input.patientId) {
    throw new Error(
      `[pinPatientFoodRecallAction] Assessment patientId mismatch: ${assessment.patientId} !== ${input.patientId}`
    );
  }

  if (input.expectedVersion !== undefined && assessment.version !== input.expectedVersion) {
    throw new Error(
      `[pinPatientFoodRecallAction] Concurrent modification detected. Expected version ${input.expectedVersion}, found ${assessment.version}`
    );
  }

  const rawAnalysis = assessment.sections?.foodRecallAnalysis;
  if (!rawAnalysis) {
    throw new Error(
      `[pinPatientFoodRecallAction] Assessment ${input.assessmentId} does not contain valid foodRecallAnalysis section`
    );
  }

  const analysis = UnifiedFoodRecallAnalysisSchema.parse(rawAnalysis);

  const startDate = analysis.recallMeta.startDate ?? '';
  const endDate = analysis.recallMeta.endDate ?? '';
  const dateRange = startDate && endDate ? `${startDate} - ${endDate}` : startDate || endDate || 'N/A';

  const snapshot: PinnedFoodRecallSnapshot = PinnedFoodRecallSnapshotSchema.parse({
    assessmentId: assessment.id,
    recallScope: assessment.recallScope ?? analysis.recallMeta.recallScope,
    dateRange,
    recordedDays: analysis.overallAverages.recordedDaysCount || analysis.recallMeta.recordedDays || 1,
    avgCaloriesKcal: analysis.overallAverages.avgDailyCaloriesKcal,
    avgProteinG: analysis.overallAverages.avgDailyProteinG,
    avgCarbsG: analysis.overallAverages.avgDailyCarbsG,
    avgFatG: analysis.overallAverages.avgDailyFatG,
    avgFiberG: analysis.overallAverages.avgDailyFiberG,
    macroSplitPct: analysis.overallAverages.macroCalorieSplitPct,
    topDefects: analysis.clinicalAssessment.identifiedNutritionalDefects
      .slice(0, 3)
      .map((d) => d.issue),
    pinnedAt: new Date().toISOString(),
    pinnedBy: staffUser ?? 'staff',
  });

  await patientGateway.updateCustomFields(input.patientId, {
    custom_pinned_food_recall_json: JSON.stringify(snapshot),
  });

  try {
    revalidateTag(`patient-${input.patientId}`, 'max');
  } catch {
    // Graceful fallback in non-request contexts or unit tests
  }

  return {
    success: true,
    patientId: input.patientId,
    pinnedSnapshot: snapshot,
    messageAr: 'تم تثبيت الاستدعاء الغذائي في ملف المريض بنجاح',
    messageEn: 'Food recall successfully pinned to patient dossier',
  };
}

/**
 * Server Action: Unpin food recall snapshot from Patient ERPNext DocType.
 */
export async function unpinPatientFoodRecallAction(
  rawInput: UnpinPatientFoodRecallInput,
  deps?: Pick<PinActionDependencies, 'patientGateway'>
): Promise<PinPatientFoodRecallResult> {
  const isTestMode = Boolean(deps?.patientGateway);
  if (!isTestMode) {
    await requireStaff();
  }

  const input = UnpinPatientFoodRecallInputSchema.parse(rawInput);
  const patientGateway = deps?.patientGateway ?? erpnextPatientGateway;

  await patientGateway.updateCustomFields(input.patientId, {
    custom_pinned_food_recall_json: null,
  });

  try {
    revalidateTag(`patient-${input.patientId}`, 'max');
  } catch {
    // Graceful fallback in non-request contexts or unit tests
  }

  return {
    success: true,
    patientId: input.patientId,
    pinnedSnapshot: null,
    messageAr: 'تم إلغاء تثبيت الاستدعاء الغذائي من الملف بنجاح',
    messageEn: 'Food recall successfully unpinned from patient dossier',
  };
}
