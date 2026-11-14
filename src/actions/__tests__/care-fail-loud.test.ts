import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRequireStaff = vi.fn();
const mockErpGet = vi.fn();
const mockErpPut = vi.fn();
const mockLogAudit = vi.fn();
const mockRevalidatePath = vi.fn();
const mockGatewayGetSessions = vi.fn();
const mockGatewayGetVitals = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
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
    recordQuickVitals: vi.fn(),
  },
}));

import {
  getOnlineCareTaskboardAction,
  approveAssessmentAction,
} from '@/actions/online-care';
import { getCareSessionsAction, getVitalsLedgerAction } from '@/actions/care';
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
});
