import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRequireStaff = vi.fn();
const mockErpGet = vi.fn();
const mockErpPut = vi.fn();
const mockLogAudit = vi.fn();
const mockRevalidatePath = vi.fn();
const mockRevalidateTag = vi.fn();
const mockGatewayGetSessions = vi.fn();
const mockGatewayGetVitals = vi.fn();
const mockGatewayRecordVitals = vi.fn();
const mockGatewayUpdateVitals = vi.fn();
const mockGatewayDeleteVitals = vi.fn();
const mockResumeHeldFlows = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
  revalidateTag: (...args: unknown[]) => mockRevalidateTag(...args),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: (...args: unknown[]) => mockRequireStaff(...args),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: (...args: unknown[]) => mockErpGet(...args),
    put: (...args: unknown[]) => mockErpPut(...args),
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

vi.mock('@/modules/care/infrastructure/erpnext-care.gateway', () => ({
  careGateway: {
    getSessions: (...args: unknown[]) => mockGatewayGetSessions(...args),
    updateSessionStatus: vi.fn(),
    getVitalsLedger: (...args: unknown[]) => mockGatewayGetVitals(...args),
    recordQuickVitals: (...args: unknown[]) => mockGatewayRecordVitals(...args),
    updateQuickVitals: (...args: unknown[]) => mockGatewayUpdateVitals(...args),
    deleteQuickVitals: (...args: unknown[]) => mockGatewayDeleteVitals(...args),
  },
}));

vi.mock('@/modules/assessments/application/resume-held-after-vitals.service', () => ({
  resumeHeldAssessmentFlowsForAppointment: (...args: unknown[]) => mockResumeHeldFlows(...args),
  resumeHeldAssessmentFlowsForPatient: vi.fn().mockResolvedValue({
    dispatchesUnlocked: 0,
    dispatchesAttempted: 0,
    dispatchesSent: 0,
    aiAnalysesDispatched: 0,
  }),
}));

import {
  getOnlineCareTaskboardAction,
  approveAssessmentAction,
} from '@/actions/online-care';
import {
  getCareSessionsAction,
  getVitalsLedgerAction,
  updateQuickVitalsAction,
  deleteQuickVitalsAction,
} from '@/actions/care';
import { UNPROVISIONED_ERPNEXT_QUERY_FIELDS } from '@/modules/care/infrastructure/erpnext-care.schema';

describe('Care & Online-Care Actions — Fail Loud & Zero Mock Guarantees', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStaff.mockResolvedValue({
      userId: 'usr-1',
      email: 'dr.sara@nutrishift.eg',
      name: 'د. سارة حسام',
      kind: 'staff',
      staffRole: 'dietitian',
    });
  });

  it('returns empty arrays with zero mock patients and queries only permitted Patient Assessment fields', async () => {
    mockErpGet.mockResolvedValueOnce([]);

    const res = await getOnlineCareTaskboardAction();
    const decodedUrl = decodeURIComponent(String(mockErpGet.mock.calls[0]?.[0] || ''));

    expect(res.success).toBe(true);
    expect(res.data?.pendingAssessments).toEqual([]);
    expect(res.data?.mealPlansDue).toEqual([]);
    expect(decodedUrl).not.toContain('"status"');
    for (const forbidden of UNPROVISIONED_ERPNEXT_QUERY_FIELDS) {
      expect(decodedUrl).not.toContain(`"${forbidden}"`);
    }
    expect(JSON.stringify(res)).not.toContain('ياسمين محمود');
    expect(JSON.stringify(res)).not.toContain('أحمد فؤاد');
  });

  it('fails loudly when ERPNext throws during getOnlineCareTaskboardAction', async () => {
    mockErpGet.mockRejectedValueOnce(new Error('ERPNext 503 Service Unavailable'));

    const res = await getOnlineCareTaskboardAction();

    expect(res.success).toBe(false);
    expect(res.error).toContain('ERPNext 503 Service Unavailable');
    expect(res.data).toBeUndefined();
  });

  it('logs authenticated staff identity (never admin@clinic.local) on approveAssessmentAction', async () => {
    mockErpPut.mockResolvedValueOnce({ name: 'ASSESS-104' });

    const res = await approveAssessmentAction('ASSESS-104');

    expect(res.success).toBe(true);
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'dr.sara@nutrishift.eg',
        actorRole: 'dietitian',
        action: 'APPROVE_PATIENT_ASSESSMENT',
        targetId: 'ASSESS-104',
      })
    );
    expect(mockLogAudit).not.toHaveBeenCalledWith(
      expect.objectContaining({ actor: 'admin@clinic.local' })
    );
  });

  it('fails loudly when approveAssessmentAction receives empty id or ERPNext error', async () => {
    const emptyRes = await approveAssessmentAction('   ');
    expect(emptyRes.success).toBe(false);
    expect(emptyRes.error).toContain('assessmentId is required');

    mockErpPut.mockRejectedValueOnce(new Error('ERPNext Permission Denied'));
    const erpRes = await approveAssessmentAction('ASSESS-999');
    expect(erpRes.success).toBe(false);
    expect(erpRes.error).toContain('ERPNext Permission Denied');
  });

  it('fails loudly in getCareSessionsAction and getVitalsLedgerAction when gateway rejects', async () => {
    mockGatewayGetSessions.mockRejectedValueOnce(new Error('ERPNext Patient Appointment read error'));
    const sessRes = await getCareSessionsAction({ modality: 'physical-clinic' });
    expect(sessRes.success).toBe(false);
    expect(sessRes.error).toContain('ERPNext Patient Appointment read error');

    mockGatewayGetVitals.mockRejectedValueOnce(new Error('ERPNext Vital Signs read error'));
    const vitalsRes = await getVitalsLedgerAction();
    expect(vitalsRes.success).toBe(false);
    expect(vitalsRes.error).toContain('ERPNext Vital Signs read error');
  });

  it('updates existing vitals in place via updateQuickVitalsAction, busts cache tags, and resumes held flows', async () => {
    const updatedRecord = {
      id: 'HLC-VTS-2026-00039',
      patientId: 'PAT-2026-00024',
      patientName: 'سارة أحمد',
      appointmentId: 'HLC-APP-2026-00106',
      recordedDate: '2026-12-29',
      source: 'physical-clinic' as const,
      weightKg: 79.5,
      heightCm: 160,
      bmi: 31.05,
    };
    mockGatewayUpdateVitals.mockResolvedValueOnce(updatedRecord);

    const res = await updateQuickVitalsAction({
      vitalSignsId: 'HLC-VTS-2026-00039',
      expectedModified: '2026-12-29 19:18:41.000000',
      patientId: 'PAT-2026-00024',
      appointmentId: 'HLC-APP-2026-00106',
      weightKg: 79.5,
      heightCm: 160,
    });

    expect(res.success).toBe(true);
    expect(res.data).toEqual(updatedRecord);
    expect(mockGatewayUpdateVitals).toHaveBeenCalledTimes(1);
    expect(mockGatewayRecordVitals).not.toHaveBeenCalled();
    expect(mockResumeHeldFlows).toHaveBeenCalledWith('HLC-APP-2026-00106', 'PAT-2026-00024');
    expect(mockRevalidateTag).toHaveBeenCalledWith('patient-PAT-2026-00024', { expire: 0 });
    expect(mockRevalidateTag).toHaveBeenCalledWith('doctype-vital_signs', { expire: 0 });
    expect(mockRevalidateTag).toHaveBeenCalledWith('care-hub', { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/appointments');
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-00024');
  });

  it('rejects missing vitalSignsId loudly with formatted error (never raw Zod JSON)', async () => {
    const res = await updateQuickVitalsAction({
      vitalSignsId: '',
      patientId: 'PAT-2026-00024',
      weightKg: 79.5,
      heightCm: 160,
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('Vital Signs ID is required');
    expect(res.error).not.toContain('"code":');
    expect(mockGatewayUpdateVitals).not.toHaveBeenCalled();
  });

  it('surfaces gateway errors loudly on updateQuickVitalsAction', async () => {
    mockGatewayUpdateVitals.mockRejectedValueOnce(new Error('Conflict: modified by another user'));

    const res = await updateQuickVitalsAction({
      vitalSignsId: 'HLC-VTS-2026-00039',
      patientId: 'PAT-2026-00024',
      weightKg: 79.5,
      heightCm: 160,
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('Conflict: modified by another user');
  });

  it('deletes vitals via deleteQuickVitalsAction using clinicalPractitioners guard and busts cache tags incl. appointmentId', async () => {
    mockGatewayDeleteVitals.mockResolvedValueOnce({ appointmentId: 'HLC-APP-2026-00106' });

    const res = await deleteQuickVitalsAction({
      vitalSignsId: 'HLC-VTS-2026-00039',
      patientId: 'PAT-2026-00024',
      expectedModified: '2026-12-29 19:18:41.000000',
    });

    expect(res.success).toBe(true);
    expect(mockRequireStaff).toHaveBeenCalledWith('admin', 'clinic_manager', 'dietitian', 'nurse');
    expect(mockGatewayDeleteVitals).toHaveBeenCalledWith(
      {
        vitalSignsId: 'HLC-VTS-2026-00039',
        patientId: 'PAT-2026-00024',
        expectedModified: '2026-12-29 19:18:41.000000',
      },
      expect.objectContaining({ email: 'dr.sara@nutrishift.eg', role: 'dietitian' })
    );
    expect(mockRevalidateTag).toHaveBeenCalledWith('patient-PAT-2026-00024', { expire: 0 });
    expect(mockRevalidateTag).toHaveBeenCalledWith('doctype-vital_signs', { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/appointments');
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-00024');
  });

  it('rejects empty vitalSignsId loudly on deleteQuickVitalsAction', async () => {
    const res = await deleteQuickVitalsAction({
      vitalSignsId: '   ',
      patientId: 'PAT-2026-00024',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('Vital Signs ID is required');
    expect(mockGatewayDeleteVitals).not.toHaveBeenCalled();
  });

  it('surfaces gateway errors loudly on deleteQuickVitalsAction', async () => {
    mockGatewayDeleteVitals.mockRejectedValueOnce(new Error('Cannot delete linked vital signs'));

    const res = await deleteQuickVitalsAction({
      vitalSignsId: 'HLC-VTS-2026-00039',
      patientId: 'PAT-2026-00024',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('Cannot delete linked vital signs');
  });
});
