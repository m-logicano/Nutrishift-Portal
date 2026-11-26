'use server';

import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import type { PatientDoc } from '@/lib/erpnext/types';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import {
  PinnedSymptomsSnapshotSchema,
  type PinnedSymptomsSnapshot,
  SymptomsComplaintSectionsSchema,
} from '@/modules/assessments/domain/symptoms-complaint.types';

const PinPatientSymptomsInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
  assessmentId: z.string().uuid('Invalid assessment UUID'),
  expectedVersion: z.number().int().positive().optional(),
});

export type PinPatientSymptomsInput = z.infer<typeof PinPatientSymptomsInputSchema>;

const UnpinPatientSymptomsInputSchema = z.object({
  patientId: z.string().min(1, 'Patient ID is required'),
});

export type UnpinPatientSymptomsInput = z.infer<typeof UnpinPatientSymptomsInputSchema>;

export interface PinPatientSymptomsResult {
  readonly success: boolean;
  readonly patientId: string;
  readonly pinnedSnapshot: PinnedSymptomsSnapshot | null;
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
 * Server Action: Pin an approved symptoms assessment snapshot to Patient ERPNext DocType.
 * Complies with Architectural Rules:
 * - Server Actions are for mutations ONLY (Rule 15)
 * - Optimistic locking check against assessment.version
 * - Strict validation against PinnedSymptomsSnapshotSchema
 */
export async function pinPatientSymptomsAction(
  rawInput: PinPatientSymptomsInput,
  deps?: PinActionDependencies
): Promise<PinPatientSymptomsResult> {
  const isTestMode = Boolean(deps?.ledgerRepo || deps?.patientGateway);
  let staffUser = deps?.currentUserId;

  if (!isTestMode) {
    const session = await requireStaff();
    staffUser = session.email ?? 'staff';
  }

  const input = PinPatientSymptomsInputSchema.parse(rawInput);
  const ledgerRepo = deps?.ledgerRepo ?? assessmentLedgerRepository;
  const patientGateway = deps?.patientGateway ?? erpnextPatientGateway;

  const assessment = await ledgerRepo.findById(input.assessmentId);
  if (!assessment) {
    throw new Error(`[pinPatientSymptomsAction] Assessment not found: ${input.assessmentId}`);
  }

  if (assessment.status !== 'Approved') {
    throw new Error(
      `[pinPatientSymptomsAction] Cannot pin symptoms assessment: assessment must be in Approved status (current: ${assessment.status})`
    );
  }

  if (assessment.patientId !== input.patientId) {
    throw new Error(
      `[pinPatientSymptomsAction] Assessment patientId mismatch: ${assessment.patientId} !== ${input.patientId}`
    );
  }

  if (input.expectedVersion !== undefined && assessment.version !== input.expectedVersion) {
    throw new Error(
      `[pinPatientSymptomsAction] Concurrent modification detected. Expected version ${input.expectedVersion}, found ${assessment.version}`
    );
  }

  const rawChiefComplaints =
    assessment.sections?.chiefComplaints ||
    (assessment.sections as Record<string, unknown>)?.['chiefComplaints'];

  if (!rawChiefComplaints) {
    throw new Error(
      `[pinPatientSymptomsAction] Assessment ${input.assessmentId} does not contain valid chiefComplaints section`
    );
  }

  const complaints = SymptomsComplaintSectionsSchema.shape.chiefComplaints.parse(rawChiefComplaints);

  const snapshot: PinnedSymptomsSnapshot = PinnedSymptomsSnapshotSchema.parse({
    assessmentId: assessment.id,
    submittedAt: complaints.submittedAt || (assessment.submittedAt ? String(assessment.submittedAt) : undefined),
    pinnedAt: new Date().toISOString(),
    pinnedBy: staffUser ?? 'staff',
    totalReported: complaints.totalReported || complaints.items.length,
    items: complaints.items.map((it) => ({
      order: it.order,
      symptom: it.symptom,
      severity: it.severity ?? null,
      duration: it.duration ?? null,
      aggravatingFactors: it.aggravatingFactors ?? null,
      relievingFactors: it.relievingFactors ?? null,
      notes: it.notes ?? null,
    })),
    generalRemarks: complaints.patientGeneralRemarks ?? null,
  });

  await patientGateway.updateCustomFields(input.patientId, {
    custom_pinned_symptoms_json: JSON.stringify(snapshot),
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
    messageAr: 'تم تثبيت تقييم الأعراض في ملف المريض بنجاح',
    messageEn: 'Symptoms assessment successfully pinned to patient dossier',
  };
}

/**
 * Server Action: Unpin symptoms assessment snapshot from Patient ERPNext DocType.
 */
export async function unpinPatientSymptomsAction(
  rawInput: UnpinPatientSymptomsInput,
  deps?: Pick<PinActionDependencies, 'patientGateway'>
): Promise<PinPatientSymptomsResult> {
  const isTestMode = Boolean(deps?.patientGateway);
  if (!isTestMode) {
    await requireStaff();
  }

  const input = UnpinPatientSymptomsInputSchema.parse(rawInput);
  const patientGateway = deps?.patientGateway ?? erpnextPatientGateway;

  await patientGateway.updateCustomFields(input.patientId, {
    custom_pinned_symptoms_json: null,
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
    messageAr: 'تم إلغاء تثبيت تقييم الأعراض من الملف بنجاح',
    messageEn: 'Symptoms assessment successfully unpinned from patient dossier',
  };
}
