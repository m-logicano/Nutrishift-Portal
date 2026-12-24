import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  requirePermission: vi.fn(),
  assertNotImpersonating: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  deletePatientByStaff: vi.fn(),
  deactivatePatientAccountByStaff: vi.fn(),
  reactivatePatientAccountByStaff: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({ requireStaff: mocks.requireStaff }));
vi.mock('@/modules/auth/application/permission-engine', async () => {
  const actual = await vi.importActual<typeof import('@/modules/auth/application/permission-engine')>(
    '@/modules/auth/application/permission-engine'
  );
  return { ...actual, requirePermission: mocks.requirePermission };
});
vi.mock('@/modules/auth/application/impersonation.service', () => ({
  assertNotImpersonating: mocks.assertNotImpersonating,
}));
vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
}));
vi.mock('../patient-lifecycle.service', () => ({
  deletePatientByStaff: mocks.deletePatientByStaff,
  deactivatePatientAccountByStaff: mocks.deactivatePatientAccountByStaff,
  reactivatePatientAccountByStaff: mocks.reactivatePatientAccountByStaff,
}));

import { UnauthorizedError } from '@/modules/auth/application/permission-engine';
import {
  deactivatePatientAccountAction,
  deletePatientAction,
} from '../patient-lifecycle.actions';

describe('patient-lifecycle.actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({ email: 'admin@nutri-shift.com', staffRole: 'admin' });
    mocks.requirePermission.mockResolvedValue({});
    mocks.assertNotImpersonating.mockResolvedValue(undefined);
  });

  it('denies deletePatientAction when RBAC permission is missing', async () => {
    mocks.requirePermission.mockRejectedValueOnce(
      new UnauthorizedError('clinical:patients:delete')
    );

    const res = await deletePatientAction({ patientId: 'PAT-2026-00001' }, 'en');
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('UNAUTHORIZED');
    }
    expect(mocks.deletePatientByStaff).not.toHaveBeenCalled();
  });

  it('blocks deletePatientAction during staff impersonation', async () => {
    mocks.assertNotImpersonating.mockRejectedValueOnce(
      new Error('IMPERSONATION_RESTRICTED: blocked')
    );

    const res = await deletePatientAction({ patientId: 'PAT-2026-00001' }, 'en');
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('IMPERSONATING');
    }
    expect(mocks.deletePatientByStaff).not.toHaveBeenCalled();
  });

  it('invalidates patient and directory caches after deactivation', async () => {
    mocks.deactivatePatientAccountByStaff.mockResolvedValueOnce({
      patientId: 'PAT-2026-00001',
      partialFailure: false,
      targetResults: {
        sessionRevocation: { status: 'succeeded' },
        portalUser: { status: 'succeeded' },
        patient: { status: 'succeeded' },
        customer: { status: 'succeeded' },
      },
    });

    const res = await deactivatePatientAccountAction({ patientId: 'PAT-2026-00001' }, 'en');
    expect(res.success).toBe(true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-2026-00001');
    expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-patient', { expire: 0 });
  });
});
