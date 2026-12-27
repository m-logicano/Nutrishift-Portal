import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedError } from '@/modules/auth/application/permission-engine';
import type { PatientDoc } from '@/lib/erpnext/types';
import type { AdminEditPatientDeps } from '../admin-edit-patient.service';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  requirePermission: vi.fn(),
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/auth/application/permission-engine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/auth/application/permission-engine')>();
  return {
    ...actual,
    requirePermission: mocks.requirePermission,
  };
});

vi.mock('next/cache', () => ({
  revalidateTag: mocks.revalidateTag,
  revalidatePath: mocks.revalidatePath,
}));

import {
  updatePatientClinicalAction,
  updatePatientIdentityAction,
  updatePatientInsuranceAction,
  updatePatientNutritionSectionAction,
} from '../admin-edit-patient.actions';

function makeDeps(): AdminEditPatientDeps {
  const doc: PatientDoc = {
    name: 'PAT-1',
    patient_name: 'Mona Hassan',
    status: 'Active',
    custom_subscription_tier: 'free',
    modified: '2026-11-18 10:00:00',
  };
  return {
    patientGateway: {
      findPatientByCode: vi.fn().mockResolvedValue(doc),
      updatePatientIdentity: vi.fn().mockResolvedValue({ ...doc, patient_name: 'Mona Updated' }),
      updatePatientInsurance: vi.fn().mockResolvedValue({ ...doc, custom_insurance_company: 'Bupa' }),
      updateClinicalProfile: vi.fn().mockResolvedValue({ ...doc, allergies: 'Peanuts' }),
    },
    logAuditFn: vi.fn().mockResolvedValue(undefined),
    syncExternalPatient: vi.fn().mockResolvedValue({ skipped: true }),
  };
}

describe('admin-edit-patient.actions RBAC & cache invalidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      userId: 'u-1',
      email: 'admin@clinic.com',
      name: 'Admin',
      staffRole: 'admin',
      role: 'admin',
      kind: 'staff',
    });
    mocks.requirePermission.mockResolvedValue({
      userId: 'u-1',
      roleId: 'admin',
      permissions: ['clinical:medical_records:write'],
      isImpersonating: false,
    });
  });

  it('blocks accountant from editing patient identity or insurance', async () => {
    mocks.requireStaff.mockResolvedValue({
      userId: 'u-acc',
      email: 'acc@clinic.com',
      name: 'Accountant',
      staffRole: 'accountant',
      role: 'accountant',
      kind: 'staff',
    });

    const idRes = await updatePatientIdentityAction(
      { patientId: 'PAT-1', patientName: 'Updated Name' },
      'en',
      makeDeps()
    );
    const insRes = await updatePatientInsuranceAction(
      { patientId: 'PAT-1', isSelfPay: true },
      'en',
      makeDeps()
    );

    expect(idRes.success).toBe(false);
    expect(insRes.success).toBe(false);
    if (!idRes.success) expect(idRes.code).toBe('UNAUTHORIZED');
    if (!insRes.success) expect(insRes.code).toBe('UNAUTHORIZED');
  });

  it('blocks receptionist from editing clinical or nutrition sections via live requirePermission', async () => {
    mocks.requireStaff.mockResolvedValue({
      userId: 'u-rec',
      email: 'desk@clinic.com',
      name: 'Reception',
      staffRole: 'receptionist',
      role: 'receptionist',
      kind: 'staff',
    });
    mocks.requirePermission.mockRejectedValue(new UnauthorizedError('clinical:medical_records:write'));

    const clinRes = await updatePatientClinicalAction(
      { patientId: 'PAT-1', allergies: 'Peanuts' },
      'en',
      makeDeps()
    );
    const nutRes = await updatePatientNutritionSectionAction(
      { patientId: 'PAT-1', section: 'eatingBehavior', data: { earlyHunger: 'yes' } },
      'en',
      makeDeps()
    );

    expect(clinRes.success).toBe(false);
    expect(nutRes.success).toBe(false);
    if (!clinRes.success) expect(clinRes.code).toBe('UNAUTHORIZED');
    if (!nutRes.success) expect(nutRes.code).toBe('UNAUTHORIZED');
  });

  it('invalidates patient tag, profile path, and directory path on successful identity edit', async () => {
    const res = await updatePatientIdentityAction(
      {
        patientId: 'PAT-1',
        expectedModified: '2026-11-18 10:00:00',
        patientName: 'Mona Updated',
        mobile: '',
      },
      'en',
      makeDeps()
    );

    expect(res.success).toBe(true);
    expect(mocks.revalidateTag).toHaveBeenCalledWith('patient-PAT-1', { expire: 0 });
    expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-patient', { expire: 0 });
    expect(mocks.revalidateTag).toHaveBeenCalledWith('doctype-patient-count', { expire: 0 });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients/PAT-1');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/patients');
  });

  it('returns fieldErrors on Zod validation failure without calling ERPNext', async () => {
    const deps = makeDeps();
    const res = await updatePatientIdentityAction(
      { patientId: 'PAT-1', patientName: 'A' },
      'en',
      deps
    );

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.code).toBe('VALIDATION');
      expect(res.fieldErrors?.patientName).toBeDefined();
    }
    expect(deps.patientGateway.updatePatientIdentity).not.toHaveBeenCalled();
  });
});
