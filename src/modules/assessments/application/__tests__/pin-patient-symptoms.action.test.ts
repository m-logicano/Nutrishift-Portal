import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  pinPatientSymptomsAction,
  unpinPatientSymptomsAction,
} from '../pin-patient-symptoms.action';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import type { SymptomsComplaintSections } from '@/modules/assessments/domain/symptoms-complaint.types';

describe('PinPatientSymptomsAction', () => {
  const mockComplaintsSection: SymptomsComplaintSections['chiefComplaints'] = {
    totalReported: 2,
    submittedAt: '2026-11-20T10:00:00Z',
    patientGeneralRemarks: 'Worse after fatty meals',
    items: [
      {
        order: 1,
        symptom: 'انتفاخ مزمن وعسر هضم',
        severity: 8,
        duration: 'منذ 3 أشهر',
        aggravatingFactors: 'البقوليات والحليب',
        relievingFactors: 'شاي النعناع والراحة',
        notes: 'مصحوب بتقلصات صباحية',
      },
      {
        order: 2,
        symptom: 'خمول شديد بعد الغداء',
        severity: 6,
        duration: 'منذ شهرين',
        aggravatingFactors: 'الوجبات الغنية بالنشويات',
        relievingFactors: 'القهوة والمشي الخفيف',
        notes: null,
      },
    ],
  };

  const mockApprovedEntry: PatientAssessmentLedgerEntry = {
    id: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
    externalSubmissionId: 'sub-sym-001',
    formId: '3-symptoms-complain-form',
    appointmentId: null,
    dispatchId: null,
    patientId: 'PAT-001',
    patientNameSubmitted: 'Test Patient',
    patientPhoneSubmitted: '01011111111',
    patientEmailSubmitted: null,
    status: 'Approved',
    modality: 'online-care',
    assessmentType: 'symptoms',
    identityTier: 'EXACT_MATCH',
    conflictReason: null,
    warnings: [],
    vitals: {},
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {
      chiefComplaints: mockComplaintsSection,
    },
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'pending' },
      erpnext_vitals: { status: 'pending' },
    },
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: 'dietitian-1',
    reviewedAt: '2026-11-20T11:00:00Z',
    version: 1,
    submittedAt: '2026-11-20T10:00:00Z',
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-11-20T11:00:00Z',
  };

  const mockFindById = vi.fn();
  const mockUpdateCustomFields = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockFindById.mockResolvedValue(mockApprovedEntry);
    mockUpdateCustomFields.mockResolvedValue({ name: 'PAT-001' });
  });

  it('pins approved symptoms complaint assessment successfully with compact snapshot', async () => {
    const res = await pinPatientSymptomsAction(
      {
        patientId: 'PAT-001',
        assessmentId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
        expectedVersion: 1,
      },
      {
        ledgerRepo: { findById: mockFindById },
        patientGateway: { updateCustomFields: mockUpdateCustomFields },
        currentUserId: 'dr-nouran',
      }
    );

    expect(res.success).toBe(true);
    expect(res.patientId).toBe('PAT-001');
    expect(res.pinnedSnapshot).not.toBeNull();
    expect(res.pinnedSnapshot?.assessmentId).toBe('a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d');
    expect(res.pinnedSnapshot?.items).toHaveLength(2);
    expect(res.pinnedSnapshot?.items[0].symptom).toBe('انتفاخ مزمن وعسر هضم');
    expect(res.pinnedSnapshot?.items[0].severity).toBe(8);
    expect(res.pinnedSnapshot?.pinnedBy).toBe('dr-nouran');

    expect(mockUpdateCustomFields).toHaveBeenCalledWith('PAT-001', {
      custom_pinned_symptoms_json: expect.any(String),
    });
  });

  it('fails loudly when assessment is not found', async () => {
    mockFindById.mockResolvedValue(null);

    await expect(
      pinPatientSymptomsAction(
        {
          patientId: 'PAT-001',
          assessmentId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
        },
        {
          ledgerRepo: { findById: mockFindById },
          patientGateway: { updateCustomFields: mockUpdateCustomFields },
        }
      )
    ).rejects.toThrow('Assessment not found');
  });

  it('fails loudly when assessment is not in Approved status', async () => {
    mockFindById.mockResolvedValue({
      ...mockApprovedEntry,
      status: 'Submitted',
    });

    await expect(
      pinPatientSymptomsAction(
        {
          patientId: 'PAT-001',
          assessmentId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
        },
        {
          ledgerRepo: { findById: mockFindById },
          patientGateway: { updateCustomFields: mockUpdateCustomFields },
        }
      )
    ).rejects.toThrow('must be in Approved status');
  });

  it('fails loudly on version mismatch (optimistic concurrency guard)', async () => {
    await expect(
      pinPatientSymptomsAction(
        {
          patientId: 'PAT-001',
          assessmentId: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
          expectedVersion: 2, // found is 1
        },
        {
          ledgerRepo: { findById: mockFindById },
          patientGateway: { updateCustomFields: mockUpdateCustomFields },
        }
      )
    ).rejects.toThrow('Concurrent modification detected');
  });

  it('unpins symptoms assessment and sets custom_pinned_symptoms_json to null', async () => {
    const res = await unpinPatientSymptomsAction(
      { patientId: 'PAT-001' },
      {
        patientGateway: { updateCustomFields: mockUpdateCustomFields },
      }
    );

    expect(res.success).toBe(true);
    expect(res.pinnedSnapshot).toBeNull();
    expect(mockUpdateCustomFields).toHaveBeenCalledWith('PAT-001', {
      custom_pinned_symptoms_json: null,
    });
  });
});
