import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { AssessmentConflictError } from '@/modules/assessments/domain/assessment.types';

const mockExecuteQuery = vi.fn();

vi.mock('@/server/db/pool', () => ({
  assertMariaDbOrTest: vi.fn(),
  executeQuery: (...args: unknown[]) => mockExecuteQuery(...args),
  getMariaDbPool: vi.fn(() => ({})),
  isVitestRuntime: vi.fn(() => true),
}));

import { MariaDbAssessmentLedgerRepository } from '../assessment-ledger.repo';

function makeDbRow(overrides: {
  version: number;
  sections: Record<string, unknown>;
}): RowDataPacket {
  return {
    id: 'asm-cas-1',
    external_submission_id: 'sub-cas-1',
    form_id: 'evu5SnvQzaus',
    appointment_id: null,
    dispatch_id: null,
    patient_id: 'PAT-2026-00010',
    patient_name_submitted: 'Test Patient',
    patient_phone_submitted: '01012345678',
    patient_email_submitted: null,
    status: 'Submitted',
    modality: 'online-care',
    assessment_type: 'intake',
    recall_scope: null,
    identity_tier: 'Tier_1',
    conflict_reason: null,
    warnings_json: '[]',
    vitals_json: '{}',
    clinical_flags_json: '{}',
    sections_json: JSON.stringify(overrides.sections),
    raw_unmapped_json: '[]',
    sync_status_json: '{"mariadb":{"status":"synced"},"erpnext_assessment":{"status":"pending"},"erpnext_vitals":{"status":"pending"}}',
    erpnext_assessment_name: null,
    erpnext_vitals_name: null,
    staff_notes: null,
    reviewed_by: null,
    reviewed_at: null,
    version: overrides.version,
    submitted_at: '2026-11-26 20:00:00',
    created_at: '2026-11-26 20:00:00',
    updated_at: '2026-11-26 20:00:00',
  } as unknown as RowDataPacket;
}

describe('MariaDbAssessmentLedgerRepository.mergeSectionAiAnalysis CAS & Concurrency', () => {
  const repo = new MariaDbAssessmentLedgerRepository();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('guards UPDATE with AND version = ?, skips clinician-edited entries, preserves doctorSectionNotes, and retries on contention', async () => {
    const staleRow = makeDbRow({
      version: 1,
      sections: {
        doctorSectionNotes: {},
        sectionAiAnalysis: {},
        aiAnalysisMeta: {},
      },
    });

    const concurrentDoctorRow = makeDbRow({
      version: 2,
      sections: {
        doctorSectionNotes: {
          eating_behavior: {
            note: 'Doctor concurrent edit saved',
            updatedBy: 'Dr. Mahmoud',
            updatedAt: '2026-11-26 20:01:00',
          },
        },
        sectionAiAnalysis: {
          personal_history: {
            sectionId: 'personal_history',
            summaryAr: 'Clinician customized summary',
            pros: [],
            cons: [],
            suggestedActions: [],
            highlights: [],
            recommendations: [],
            matchedFields: [],
            model: 'edited-by:Dr. Mahmoud',
          },
        },
        aiAnalysisMeta: {},
      },
    });

    const mergedFinalRow = makeDbRow({
      version: 3,
      sections: {
        doctorSectionNotes: concurrentDoctorRow.sections_json
          ? (JSON.parse(String(concurrentDoctorRow.sections_json)).doctorSectionNotes as Record<string, unknown>)
          : {},
      },
    });

    mockExecuteQuery
      .mockResolvedValueOnce([staleRow])
      .mockResolvedValueOnce({ affectedRows: 0 } as ResultSetHeader)
      .mockResolvedValueOnce([concurrentDoctorRow])
      .mockResolvedValueOnce({ affectedRows: 1 } as ResultSetHeader)
      .mockResolvedValueOnce([mergedFinalRow]);

    await repo.mergeSectionAiAnalysis({
      id: 'asm-cas-1',
      executionId: 'exec-new-2',
      sectionAiAnalysis: {
        personal_history: {
          sectionId: 'personal_history',
          summaryAr: 'AI should NOT overwrite edited-by clinician section',
          pros: [],
          cons: [],
          suggestedActions: [],
          highlights: [],
          recommendations: [],
          matchedFields: [],
          model: 'gpt-4o-mini',
        },
        eating_behavior: {
          sectionId: 'eating_behavior',
          summaryAr: 'AI updated eating behavior',
          pros: [{ textAr: 'انتظام الوجبات', fieldIds: ['mealsPerDay'] }],
          cons: [],
          suggestedActions: [],
          highlights: [],
          recommendations: [],
          matchedFields: [],
          model: 'gpt-4o-mini',
        },
      },
      aiAnalysisMeta: { executionId: 'exec-new-2' },
    });

    const updateCalls = mockExecuteQuery.mock.calls.filter(([sql]) =>
      String(sql).includes('UPDATE patient_assessments')
    );
    expect(updateCalls).toHaveLength(2);
    expect(String(updateCalls[0]?.[0])).toContain("ai_analysis_status = 'dispatched'");
    expect(String(updateCalls[0]?.[0])).toContain('WHERE id = ? AND version = ?');
    expect(updateCalls[0]?.[1]).toEqual(expect.arrayContaining(['asm-cas-1', 1]));
    expect(updateCalls[1]?.[1]).toEqual(expect.arrayContaining(['asm-cas-1', 2]));

    const persistedSections = JSON.parse(String(updateCalls[1]?.[1]?.[0]));
    expect(persistedSections.doctorSectionNotes.eating_behavior.note).toBe('Doctor concurrent edit saved');
    expect(persistedSections.sectionAiAnalysis.personal_history.summaryAr).toBe(
      'Clinician customized summary'
    );
    expect(persistedSections.sectionAiAnalysis.eating_behavior.summaryAr).toBe(
      'AI updated eating behavior'
    );
  });

  it('skips overwrite cleanly as an idempotent no-op when executionId already matches aiAnalysisMeta.executionId', async () => {
    const existingRow = makeDbRow({
      version: 4,
      sections: {
        aiAnalysisMeta: { executionId: 'exec-dup-99' },
        sectionAiAnalysis: {},
      },
    });

    mockExecuteQuery.mockResolvedValueOnce([existingRow]);

    const result = await repo.mergeSectionAiAnalysis({
      id: 'asm-cas-1',
      executionId: 'exec-dup-99',
      sectionAiAnalysis: {
        eating_behavior: {
          sectionId: 'eating_behavior',
          summaryAr: 'Should not re-write',
          pros: [],
          cons: [],
          suggestedActions: [],
          highlights: [],
          recommendations: [],
          matchedFields: [],
        },
      },
      aiAnalysisMeta: { executionId: 'exec-dup-99' },
    });

    expect(result.version).toBe(4);
    expect(mockExecuteQuery).toHaveBeenCalledTimes(1);
  });

  it('throws AssessmentConflictError when CAS lock fails across max 3 retry attempts', async () => {
    const row = makeDbRow({ version: 1, sections: {} });
    mockExecuteQuery
      .mockResolvedValueOnce([row])
      .mockResolvedValueOnce({ affectedRows: 0 } as ResultSetHeader)
      .mockResolvedValueOnce([row])
      .mockResolvedValueOnce({ affectedRows: 0 } as ResultSetHeader)
      .mockResolvedValueOnce([row])
      .mockResolvedValueOnce({ affectedRows: 0 } as ResultSetHeader);

    await expect(
      repo.mergeSectionAiAnalysis({
        id: 'asm-cas-1',
        aiAnalysisMeta: { executionId: 'exec-fail' },
      })
    ).rejects.toThrow(AssessmentConflictError);
  });
});
