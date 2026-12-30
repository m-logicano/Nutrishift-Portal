import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  AssessmentConflictError,
  type AiAnalysisStatus,
  type AssessmentModality,
  type AssessmentStatus,
  type AssessmentSyncState,
  type AssessmentType,
  type ClinicalFlags,
  type PatientAssessmentLedgerEntry,
  type RawUnmappedQuestion,
} from '../../domain/assessment.types';
import type {
  CreateAssessmentLedgerInput,
  IAssessmentLedgerRepository,
  ListAssessmentQueueFilters,
  MergeSectionAiAnalysisInput,
  TransitionAssessmentWithLockInput,
  UpdateAssessmentConclusionsInput,
  UpdateSectionAiAnalysisInput,
  UpdateSectionDoctorNoteInput,
} from '../../application/ports/assessment.ports';
import { parseJsonColumn } from './repo-helpers';

interface AssessmentLedgerRow extends RowDataPacket {
  id: string;
  external_submission_id: string;
  form_id: string;
  appointment_id: string | null;
  dispatch_id: string | null;
  patient_id: string | null;
  patient_name_submitted: string | null;
  patient_phone_submitted: string | null;
  patient_email_submitted: string | null;
  status: AssessmentStatus;
  modality: AssessmentModality;
  assessment_type: AssessmentType;
  recall_scope?: string | null;
  identity_tier: string;
  conflict_reason: string | null;
  warnings_json: string | string[];
  vitals_json: string | PatientAssessmentLedgerEntry['vitals'];
  clinical_flags_json: string | ClinicalFlags;
  sections_json: string | Record<string, unknown>;
  raw_unmapped_json: string | RawUnmappedQuestion[];
  sync_status_json: string | AssessmentSyncState;
  ai_analysis_status?: AiAnalysisStatus;
  erpnext_assessment_name: string | null;
  erpnext_vitals_name: string | null;
  staff_notes: string | null;
  private_conclusions?: string | null;
  public_recommendations?: string | null;
  conclusions_updated_by?: string | null;
  conclusions_updated_at?: string | Date | null;
  reviewed_by: string | null;
  reviewed_at: string | Date | null;
  version: number;
  submitted_at: string | Date;
  created_at: string | Date;
  updated_at: string | Date;
}

const DEFAULT_SYNC_STATE: AssessmentSyncState = {
  mariadb: { status: 'synced' },
  erpnext_assessment: { status: 'pending' },
  erpnext_vitals: { status: 'pending' },
};

const DEFAULT_FLAGS: ClinicalFlags = {
  hasChronicDiseases: false,
  hasMedications: false,
  hasAllergies: false,
  isPregnantOrLactating: false,
};

function mapLedgerRow(row: AssessmentLedgerRow): PatientAssessmentLedgerEntry {
  return {
    id: row.id,
    externalSubmissionId: row.external_submission_id,
    formId: row.form_id,
    appointmentId: row.appointment_id,
    dispatchId: row.dispatch_id,
    patientId: row.patient_id,
    patientNameSubmitted: row.patient_name_submitted,
    patientPhoneSubmitted: row.patient_phone_submitted,
    patientEmailSubmitted: row.patient_email_submitted,
    status: row.status,
    modality: row.modality,
    assessmentType: row.assessment_type,
    recallScope: (row.recall_scope as PatientAssessmentLedgerEntry['recallScope']) ?? null,
    identityTier: row.identity_tier,
    conflictReason: row.conflict_reason,
    warnings: parseJsonColumn(row.warnings_json, []),
    vitals: parseJsonColumn(row.vitals_json, {}),
    clinicalFlags: parseJsonColumn(row.clinical_flags_json, DEFAULT_FLAGS),
    sections: parseJsonColumn(row.sections_json, {}),
    rawUnmappedQuestions: parseJsonColumn(row.raw_unmapped_json, []),
    syncStatus: parseJsonColumn(row.sync_status_json, DEFAULT_SYNC_STATE),
    aiAnalysisStatus: row.ai_analysis_status ?? 'pending',
    erpnextAssessmentName: row.erpnext_assessment_name,
    erpnextVitalsName: row.erpnext_vitals_name,
    staffNotes: row.staff_notes,
    privateConclusions: row.private_conclusions ?? null,
    publicRecommendations: row.public_recommendations ?? null,
    conclusionsUpdatedBy: row.conclusions_updated_by ?? null,
    conclusionsUpdatedAt: row.conclusions_updated_at
      ? formatMariaDbDateTime(row.conclusions_updated_at)
      : null,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at ? formatMariaDbDateTime(row.reviewed_at) : null,
    version: row.version,
    submittedAt: formatMariaDbDateTime(row.submitted_at),
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export class MariaDbAssessmentLedgerRepository implements IAssessmentLedgerRepository {
  async existsByExternalSubmissionId(submissionId: string): Promise<boolean> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) {
      return false;
    }
    const rows = await executeQuery<Array<RowDataPacket & { id: string }>>(
      'SELECT id FROM patient_assessments WHERE external_submission_id = ? LIMIT 1',
      [submissionId]
    );
    return rows.length > 0;
  }

  async create(entry: CreateAssessmentLedgerInput): Promise<PatientAssessmentLedgerEntry> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const now = formatMariaDbDateTime(new Date());
    const submittedAt = formatMariaDbDateTime(entry.submittedAt);

    await executeQuery(
      `INSERT INTO patient_assessments (
        id, external_submission_id, form_id, appointment_id, dispatch_id, patient_id,
        patient_name_submitted, patient_phone_submitted, patient_email_submitted,
        status, modality, assessment_type, recall_scope, identity_tier, conflict_reason,
        warnings_json, vitals_json, clinical_flags_json, sections_json,
        raw_unmapped_json, sync_status_json, ai_analysis_status, erpnext_assessment_name, erpnext_vitals_name,
        staff_notes, private_conclusions, public_recommendations, conclusions_updated_by, conclusions_updated_at,
        reviewed_by, reviewed_at, version, submitted_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.externalSubmissionId,
        entry.formId,
        entry.appointmentId,
        entry.dispatchId,
        entry.patientId,
        entry.patientNameSubmitted,
        entry.patientPhoneSubmitted,
        entry.patientEmailSubmitted,
        entry.status,
        entry.modality,
        entry.assessmentType,
        entry.recallScope ?? null,
        entry.identityTier,
        entry.conflictReason,
        JSON.stringify(entry.warnings),
        JSON.stringify(entry.vitals),
        JSON.stringify(entry.clinicalFlags),
        JSON.stringify(entry.sections),
        JSON.stringify(entry.rawUnmappedQuestions),
        JSON.stringify(entry.syncStatus),
        entry.aiAnalysisStatus ?? 'pending',
        entry.erpnextAssessmentName,
        entry.erpnextVitalsName,
        entry.staffNotes,
        entry.privateConclusions ?? null,
        entry.publicRecommendations ?? null,
        entry.conclusionsUpdatedBy ?? null,
        entry.conclusionsUpdatedAt ? formatMariaDbDateTime(entry.conclusionsUpdatedAt) : null,
        entry.reviewedBy,
        entry.reviewedAt ? formatMariaDbDateTime(entry.reviewedAt) : null,
        entry.version,
        submittedAt,
        now,
        now,
      ]
    );

    const created = await this.findById(entry.id);
    if (!created) {
      throw new Error(`AssessmentLedgerRepository: failed reading created assessment "${entry.id}"`);
    }
    return created;
  }

  async findById(idOrExternalId: string): Promise<PatientAssessmentLedgerEntry | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) {
      return null;
    }
    const rows = await executeQuery<AssessmentLedgerRow[]>(
      `SELECT * FROM patient_assessments
       WHERE id = ? OR external_submission_id = ? OR erpnext_assessment_name = ?
       LIMIT 1`,
      [idOrExternalId, idOrExternalId, idOrExternalId]
    );
    return rows[0] ? mapLedgerRow(rows[0]) : null;
  }

  async findByPatientId(patientId: string): Promise<PatientAssessmentLedgerEntry[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<AssessmentLedgerRow[]>(
      'SELECT * FROM patient_assessments WHERE patient_id = ? ORDER BY submitted_at DESC',
      [patientId]
    );
    return rows.map(mapLedgerRow);
  }

  async findByAppointmentId(appointmentId: string): Promise<PatientAssessmentLedgerEntry[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<AssessmentLedgerRow[]>(
      'SELECT * FROM patient_assessments WHERE appointment_id = ? ORDER BY submitted_at DESC',
      [appointmentId]
    );
    return rows.map(mapLedgerRow);
  }

  async listQueue(filters: ListAssessmentQueueFilters): Promise<PatientAssessmentLedgerEntry[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filters.status && filters.status !== 'all') {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    if (filters.modality && filters.modality !== 'all') {
      clauses.push('(modality = ? OR modality = ?)');
      params.push(filters.modality, 'unassigned');
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = filters.limit ?? ASSESSMENT_CONFIG.review.defaultQueueLimit;
    params.push(limit);

    const rows = await executeQuery<AssessmentLedgerRow[]>(
      `SELECT * FROM patient_assessments ${where} ORDER BY submitted_at DESC LIMIT ?`,
      params
    );
    return rows.map(mapLedgerRow);
  }

  async transitionStatusWithLock(
    input: TransitionAssessmentWithLockInput
  ): Promise<PatientAssessmentLedgerEntry> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const existing = await this.findById(input.id);
    if (!existing) {
      throw new Error(`AssessmentLedgerRepository: assessment "${input.id}" not found`);
    }

    const resolvedPatientId = input.patientId !== undefined ? input.patientId : existing.patientId;
    if (input.nextStatus === 'Approved' && !resolvedPatientId) {
      throw new AssessmentConflictError(
        'Cannot approve an unresolved Conflict assessment without binding a verified patientId'
      );
    }

    const now = formatMariaDbDateTime(new Date());
    const result = await executeQuery<ResultSetHeader>(
      `UPDATE patient_assessments
       SET status = ?,
           patient_id = ?,
           staff_notes = ?,
           reviewed_by = ?,
           reviewed_at = ?,
           conflict_reason = ?,
           modality = ?,
           version = version + 1,
           updated_at = ?
       WHERE id = ? AND version = ?`,
      [
        input.nextStatus,
        resolvedPatientId,
        input.staffNotes !== undefined ? input.staffNotes : existing.staffNotes,
        input.reviewedBy,
        now,
        input.conflictReason !== undefined ? input.conflictReason : existing.conflictReason,
        input.modality ?? existing.modality,
        now,
        existing.id,
        input.expectedVersion,
      ]
    );

    if (result.affectedRows === 0) {
      throw new AssessmentConflictError(
        `Optimistic lock conflict updating assessment "${existing.id}" at version ${input.expectedVersion}`
      );
    }

    const updated = await this.findById(existing.id);
    if (!updated) {
      throw new Error(`AssessmentLedgerRepository: failed reading updated assessment "${existing.id}"`);
    }
    return updated;
  }

  async findLatestByPatientAndForm(
    patientId: string,
    formId?: string
  ): Promise<PatientAssessmentLedgerEntry | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) return null;

    const rows = formId
      ? await executeQuery<AssessmentLedgerRow[]>(
          `SELECT * FROM patient_assessments
           WHERE patient_id = ? AND form_id = ?
           ORDER BY submitted_at DESC LIMIT 1`,
          [patientId, formId]
        )
      : await executeQuery<AssessmentLedgerRow[]>(
          `SELECT * FROM patient_assessments
           WHERE patient_id = ?
           ORDER BY submitted_at DESC LIMIT 1`,
          [patientId]
        );
    return rows[0] ? mapLedgerRow(rows[0]) : null;
  }

  async findLatestByPhoneAndForm(
    phone: string,
    formId?: string
  ): Promise<PatientAssessmentLedgerEntry | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) return null;

    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length < 6) return null;

    const likePattern = `%${digits}`;
    const rows = formId
      ? await executeQuery<AssessmentLedgerRow[]>(
          `SELECT * FROM patient_assessments
           WHERE REPLACE(REPLACE(COALESCE(patient_phone_submitted, ''), ' ', ''), '-', '') LIKE ?
             AND form_id = ?
           ORDER BY submitted_at DESC LIMIT 1`,
          [likePattern, formId]
        )
      : await executeQuery<AssessmentLedgerRow[]>(
          `SELECT * FROM patient_assessments
           WHERE REPLACE(REPLACE(COALESCE(patient_phone_submitted, ''), ' ', ''), '-', '') LIKE ?
           ORDER BY submitted_at DESC LIMIT 1`,
          [likePattern]
        );
    return rows[0] ? mapLedgerRow(rows[0]) : null;
  }

  async mergeSectionAiAnalysis(
    input: MergeSectionAiAnalysisInput
  ): Promise<PatientAssessmentLedgerEntry> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const maxAttempts = 3;
    const incomingExecutionId = input.executionId ?? input.aiAnalysisMeta?.executionId;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const existing = await this.findById(input.id);
      if (!existing) {
        throw new Error(`AssessmentLedgerRepository: assessment "${input.id}" not found`);
      }

      const existingSections = (existing.sections ?? {}) as Record<string, unknown>;
      const prevMeta = (existingSections.aiAnalysisMeta ?? {}) as Record<string, unknown>;

      if (incomingExecutionId && prevMeta.executionId === incomingExecutionId) {
        return existing;
      }

      const prevAiSections = (existingSections.sectionAiAnalysis ?? {}) as Record<string, unknown>;
      const incomingAiSections = input.sectionAiAnalysis ?? {};
      const mergedAiSections: Record<string, unknown> = { ...prevAiSections };

      for (const [sectionId, entry] of Object.entries(incomingAiSections)) {
        const current = prevAiSections[sectionId] as { model?: string } | undefined;
        if (current?.model?.startsWith('edited-by:')) {
          continue;
        }
        mergedAiSections[sectionId] = entry;
      }

      const nextSections: Record<string, unknown> = {
        ...existingSections,
        sectionAiAnalysis: mergedAiSections,
        aiAnalysisMeta: {
          ...prevMeta,
          ...(input.aiAnalysisMeta ?? {}),
          ...(incomingExecutionId ? { executionId: incomingExecutionId } : {}),
          ...(input.validationDefects !== undefined
            ? { validationDefects: [...input.validationDefects] }
            : {}),
        },
      };

      if (input.foodRecallAnalysis) {
        nextSections.foodRecallAnalysis = input.foodRecallAnalysis;
      }

      const now = formatMariaDbDateTime(new Date());
      const result = await executeQuery<ResultSetHeader>(
        `UPDATE patient_assessments
         SET sections_json = ?,
             ai_analysis_status = 'dispatched',
             version = version + 1,
             updated_at = ?
         WHERE id = ? AND version = ?`,
        [JSON.stringify(nextSections), now, existing.id, existing.version]
      );

      if (result.affectedRows > 0) {
        const updated = await this.findById(existing.id);
        if (!updated) {
          throw new Error(`AssessmentLedgerRepository: failed reading updated assessment "${existing.id}"`);
        }
        return updated;
      }
    }

    throw new AssessmentConflictError(
      `Optimistic lock conflict merging AI analysis on "${input.id}" after ${maxAttempts} attempts`
    );
  }

  private async updateSectionJsonFieldWithLock(params: {
    id: string;
    expectedVersion: number;
    jsonKey: 'doctorSectionNotes' | 'sectionAiAnalysis';
    sectionId: string;
    entry: unknown;
    conflictLabel: string;
  }): Promise<PatientAssessmentLedgerEntry> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const existing = await this.findById(params.id);
    if (!existing) {
      throw new Error(`AssessmentLedgerRepository: assessment "${params.id}" not found`);
    }

    const existingSections = (existing.sections ?? {}) as Record<string, unknown>;
    const prevMap = (existingSections[params.jsonKey] ?? {}) as Record<string, unknown>;

    const nextSections: Record<string, unknown> = {
      ...existingSections,
      [params.jsonKey]: {
        ...prevMap,
        [params.sectionId]: params.entry,
      },
    };

    const now = formatMariaDbDateTime(new Date());
    const result = await executeQuery<ResultSetHeader>(
      `UPDATE patient_assessments
       SET sections_json = ?,
           version = version + 1,
           updated_at = ?
       WHERE id = ? AND version = ?`,
      [JSON.stringify(nextSections), now, existing.id, params.expectedVersion]
    );

    if (result.affectedRows === 0) {
      throw new AssessmentConflictError(
        `Optimistic lock conflict updating ${params.conflictLabel} on "${existing.id}" at version ${params.expectedVersion}`
      );
    }

    const updated = await this.findById(existing.id);
    if (!updated) {
      throw new Error(`AssessmentLedgerRepository: failed reading updated assessment "${existing.id}"`);
    }
    return updated;
  }

  async updateSectionDoctorNoteWithLock(
    input: UpdateSectionDoctorNoteInput
  ): Promise<PatientAssessmentLedgerEntry> {
    return this.updateSectionJsonFieldWithLock({
      id: input.id,
      expectedVersion: input.expectedVersion,
      jsonKey: 'doctorSectionNotes',
      sectionId: input.sectionId,
      entry: input.noteEntry,
      conflictLabel: 'section note',
    });
  }

  async updateSectionAiAnalysisWithLock(
    input: UpdateSectionAiAnalysisInput
  ): Promise<PatientAssessmentLedgerEntry> {
    return this.updateSectionJsonFieldWithLock({
      id: input.id,
      expectedVersion: input.expectedVersion,
      jsonKey: 'sectionAiAnalysis',
      sectionId: input.sectionId,
      entry: input.analysisEntry,
      conflictLabel: 'section AI analysis',
    });
  }

  async updateConclusionsWithLock(
    input: UpdateAssessmentConclusionsInput
  ): Promise<PatientAssessmentLedgerEntry> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const existing = await this.findById(input.id);
    if (!existing) {
      throw new Error(`AssessmentLedgerRepository: assessment "${input.id}" not found`);
    }

    const nextPrivate =
      input.privateConclusions !== undefined
        ? input.privateConclusions
        : (existing.privateConclusions ?? null);
    const nextPublic =
      input.publicRecommendations !== undefined
        ? input.publicRecommendations
        : (existing.publicRecommendations ?? null);
    const now = formatMariaDbDateTime(new Date());

    const result = await executeQuery<ResultSetHeader>(
      `UPDATE patient_assessments
       SET private_conclusions = ?,
           public_recommendations = ?,
           conclusions_updated_by = ?,
           conclusions_updated_at = ?,
           version = version + 1,
           updated_at = ?
       WHERE id = ? AND version = ?`,
      [nextPrivate, nextPublic, input.updatedBy, now, now, existing.id, input.expectedVersion]
    );

    if (result.affectedRows === 0) {
      throw new AssessmentConflictError(
        `Optimistic lock conflict updating conclusions on "${existing.id}" at version ${input.expectedVersion}`
      );
    }

    const updated = await this.findById(existing.id);
    if (!updated) {
      throw new Error(`AssessmentLedgerRepository: failed reading updated assessment "${existing.id}"`);
    }
    return updated;
  }

  async updateSyncStatus(
    id: string,
    syncStatus: AssessmentSyncState,
    refs?: { erpnextAssessmentName?: string | null; erpnextVitalsName?: string | null }
  ): Promise<void> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const now = formatMariaDbDateTime(new Date());
    await executeQuery(
      `UPDATE patient_assessments
       SET sync_status_json = ?,
           erpnext_assessment_name = COALESCE(?, erpnext_assessment_name),
           erpnext_vitals_name = COALESCE(?, erpnext_vitals_name),
           updated_at = ?
       WHERE id = ?`,
      [
        JSON.stringify(syncStatus),
        refs?.erpnextAssessmentName ?? null,
        refs?.erpnextVitalsName ?? null,
        now,
        id,
      ]
    );
  }

  async listHeldForAiAnalysisByAppointment(
    appointmentId: string
  ): Promise<PatientAssessmentLedgerEntry[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentLedgerRepository');
    if (!pool && isVitestRuntime()) {
      return [];
    }
    const rows = await executeQuery<AssessmentLedgerRow[]>(
      `SELECT * FROM patient_assessments
       WHERE appointment_id = ?
         AND ai_analysis_status = 'awaiting_prerequisites'
       ORDER BY submitted_at ASC`,
      [appointmentId]
    );
    return rows.map(mapLedgerRow);
  }

  async updateAiAnalysisStatus(id: string, status: AiAnalysisStatus): Promise<void> {
    assertMariaDbOrTest(getMariaDbPool(), 'MariaDbAssessmentLedgerRepository');
    const now = formatMariaDbDateTime(new Date());
    await executeQuery(
      `UPDATE patient_assessments
       SET ai_analysis_status = ?, updated_at = ?
       WHERE id = ?`,
      [status, now, id]
    );
  }
}

export const assessmentLedgerRepository = new MariaDbAssessmentLedgerRepository();
