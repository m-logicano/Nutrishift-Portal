import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  retrySingleTarget: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('../patient-external-sync.service', () => ({
  patientExternalSyncService: {
    retrySingleTarget: mocks.retrySingleTarget,
  },
}));

const { retryPatientExternalSyncAction } = await import('../retry-patient-sync.action');

describe('retryPatientExternalSyncAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      email: 'admin@nutrishift.com',
      staffRole: 'admin',
    });
  });

  it('requires staff authorization and retries a failed patient link', async () => {
    mocks.retrySingleTarget.mockResolvedValue({
      externalId: 'mdi-cust-42',
      created: false,
    });

    const res = await retryPatientExternalSyncAction({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00999',
      targetSystem: 'mdidiet',
      locale: 'en',
    });

    expect(mocks.requireStaff).toHaveBeenCalledWith(
      'admin',
      'clinic_manager',
      'dietitian',
      'nurse',
      'receptionist'
    );
    expect(mocks.retrySingleTarget).toHaveBeenCalledWith({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00999',
      targetSystem: 'mdidiet',
    });
    expect(res).toMatchObject({
      success: true,
      externalId: 'mdi-cust-42',
    });
  });

  it('returns localized loud error when validation fails', async () => {
    const res = await retryPatientExternalSyncAction({
      patientId: '',
      targetSystem: 'mdidiet',
      locale: 'en',
    });

    expect(res.success).toBe(false);
    expect(res.error).toBeTruthy();
    expect(mocks.retrySingleTarget).not.toHaveBeenCalled();
  });

  it('returns localized error when target sync throws', async () => {
    mocks.retrySingleTarget.mockRejectedValue(new Error('Target disabled'));

    const res = await retryPatientExternalSyncAction({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00999',
      targetSystem: 'mdidiet',
      locale: 'en',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('Target disabled');
  });
});
