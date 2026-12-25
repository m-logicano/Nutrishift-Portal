import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  erpnextPost: vi.fn(),
  getAppointmentVitalSigns: vi.fn(),
  findByFormId: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    post: mocks.erpnextPost,
    get: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('@/lib/erpnext/services', () => ({
  getAppointmentVitalSigns: mocks.getAppointmentVitalSigns,
}));

vi.mock('../../infrastructure/repositories/assessment-form-catalog.repo', () => ({
  assessmentFormCatalogRepository: {
    findByFormId: mocks.findByFormId,
  },
}));

import { ERPNextAssessmentSyncProjector } from '../../infrastructure/sync/erpnext-assessment-sync.projector';
import { mapVitalSignsDoc } from '@/modules/care/infrastructure/erpnext-care.gateway';
import type { PatientAssessmentLedgerEntry } from '../../domain/assessment.types';

function makeEntry(
  overrides: Partial<PatientAssessmentLedgerEntry> = {}
): PatientAssessmentLedgerEntry {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    externalSubmissionId: 'sub-1',
    formId: 'evu5SnvQzaus',
    appointmentId: 'APT-200',
    dispatchId: null,
    patientId: 'PAT-200',
    patientNameSubmitted: 'سارة',
    patientPhoneSubmitted: '01012345678',
    patientEmailSubmitted: null,
    status: 'Submitted',
    modality: 'online-care',
    assessmentType: 'intake',
    recallScope: null,
    identityTier: 'EXACT_CODE',
    conflictReason: null,
    warnings: [],
    vitals: { weightKg: 74, heightCm: 165, bmi: 27.2, age: 29, gender: 'Female' },
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {},
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'pending' },
      erpnext_vitals: { status: 'pending' },
    },
    aiAnalysisStatus: 'pending',
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    submittedAt: '2026-12-25 12:00:00',
    createdAt: '2026-12-25 12:00:00',
    updatedAt: '2026-12-25 12:00:00',
    ...overrides,
  };
}

describe('Modality-aware Vital Signs sync & metadata mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findByFormId.mockResolvedValue({ erpnextTemplateName: 'Nutrition Assessment Template' });
    mocks.erpnextPost.mockResolvedValue({ name: 'DOC-1' });
  });

  it('never writes ERPNext Vital Signs for physical-clinic assessments (even if W/H were submitted)', async () => {
    const projector = new ERPNextAssessmentSyncProjector();
    const res = await projector.syncResolvedAssessment(
      makeEntry({ modality: 'physical-clinic' })
    );

    expect(res.erpnext_vitals.status).toBe('skipped_clinic_authoritative');
    const vitalPostCalls = mocks.erpnextPost.mock.calls.filter(
      ([path]) => path === '/api/resource/Vital Signs'
    );
    expect(vitalPostCalls).toHaveLength(0);
  });

  it('skips creating Vital Signs when the appointment already has an existing Vital Signs doc', async () => {
    mocks.getAppointmentVitalSigns.mockResolvedValue({ name: 'VS-EXISTING-1' });
    const projector = new ERPNextAssessmentSyncProjector();

    const res = await projector.syncResolvedAssessment(
      makeEntry({ modality: 'online-care', appointmentId: 'APT-200' })
    );

    expect(res.erpnext_vitals).toEqual({
      status: 'skipped_existing_vitals',
      remoteId: 'VS-EXISTING-1',
    });
    const vitalPostCalls = mocks.erpnextPost.mock.calls.filter(
      ([path]) => path === '/api/resource/Vital Signs'
    );
    expect(vitalPostCalls).toHaveLength(0);
  });

  it('auto-syncs Vital Signs for online-care with appointment link and source/modality markers', async () => {
    mocks.getAppointmentVitalSigns.mockResolvedValue(null);
    const projector = new ERPNextAssessmentSyncProjector();

    const res = await projector.syncResolvedAssessment(
      makeEntry({ modality: 'online-care', appointmentId: 'APT-200' })
    );

    expect(res.erpnext_vitals.status).toBe('synced');
    const vitalPost = mocks.erpnextPost.mock.calls.find(
      ([path]) => path === '/api/resource/Vital Signs'
    );
    expect(vitalPost).toBeDefined();
    expect(vitalPost?.[2]).toEqual(
      expect.objectContaining({
        patient: 'PAT-200',
        appointment: 'APT-200',
        weight: 74,
        nutrition_note: expect.stringContaining('[modality:online-care] [source:patient_assessment]'),
      })
    );
  });

  it('mapVitalSignsDoc parses [modality:online-care] and [source:patient_assessment] cleanly', () => {
    const mapped = mapVitalSignsDoc({
      name: 'VS-100',
      patient: 'PAT-200',
      patient_name: 'سارة',
      appointment: 'APT-200',
      signs_date: '2026-12-25',
      signs_time: '12:00:00',
      weight: 74,
      height: 1.65,
      bmi: 27.2,
      nutrition_note: '[modality:online-care] [source:patient_assessment]\nتم التوثيق تلقائياً عبر تقييم المريض الذاتي',
    });

    expect(mapped.source).toBe('online-care');
    expect(mapped.origin).toBe('patient_assessment');
    expect(mapped.isSelfReported).toBe(true);
    expect(mapped.appointmentId).toBe('APT-200');
  });
});
