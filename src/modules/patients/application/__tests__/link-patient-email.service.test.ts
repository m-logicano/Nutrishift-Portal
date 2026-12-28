import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  linkPatientEmailByStaff,
  type LinkPatientEmailDeps,
} from '../link-patient-email.service';
import { PatientStatusForbiddenError } from '../admin-edit-patient.service';

function createDeps(): LinkPatientEmailDeps {
  return {
    patientGateway: {
      findPatientByCode: vi.fn(),
      findPatientsByEmail: vi.fn().mockResolvedValue([]),
      findPatientsByCustomer: vi.fn().mockResolvedValue([]),
      updatePatientEmailAndCustomer: vi.fn().mockResolvedValue({}),
    },
    customerGateway: {
      getCustomerById: vi.fn(),
      findCustomerByIdentifier: vi.fn().mockResolvedValue(null),
      createCustomer: vi.fn(),
      updateCustomerEmail: vi.fn().mockResolvedValue({}),
    },
    userGateway: {
      getUserWithRoles: vi.fn().mockResolvedValue(null),
      renameFrappeUser: vi.fn().mockResolvedValue('sara@gmail.com'),
    },
    logAuditFn: vi.fn().mockResolvedValue(undefined),
    recordSecurityAudit: vi.fn().mockResolvedValue(undefined),
  };
}

describe('linkPatientEmailByStaff (Passwordless Gmail Linking)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects receptionist role (requires admin or clinic_manager)', async () => {
    const deps = createDeps();
    await expect(
      linkPatientEmailByStaff(
        { email: 'rec@clinic.com', staffRole: 'receptionist' },
        { patientId: 'PAT-1', newEmail: 'sara@gmail.com' },
        deps
      )
    ).rejects.toThrow(PatientStatusForbiddenError);
  });

  it('replaces synthetic email with real Gmail on Patient + Customer and migrates existing Frappe User', async () => {
    const deps = createDeps();
    vi.mocked(deps.patientGateway.findPatientByCode).mockResolvedValueOnce({
      name: 'PAT-1',
      patient_name: 'Sara',
      email: '201012345678@portal.nutri-shift.com',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'free',
    });
    vi.mocked(deps.customerGateway.getCustomerById).mockResolvedValueOnce({
      name: 'CUST-1',
      customer_name: 'Sara',
      email_id: '201012345678@portal.nutri-shift.com',
    });
    vi.mocked(deps.patientGateway.findPatientsByCustomer).mockResolvedValueOnce([
      {
        name: 'PAT-1',
        patient_name: 'Sara',
        status: 'Active',
        custom_subscription_tier: 'free',
      },
    ]);
    vi.mocked(deps.userGateway.getUserWithRoles)
      .mockResolvedValueOnce(null) // target Gmail has no Frappe User
      .mockResolvedValueOnce({
        name: '201012345678@portal.nutri-shift.com',
        email: '201012345678@portal.nutri-shift.com',
        fullName: 'Sara',
        enabled: true,
        userType: 'Website User',
        roles: ['Customer'],
      }); // old synthetic email had a Phone+Password Frappe User

    const res = await linkPatientEmailByStaff(
      { email: 'mgr@clinic.com', staffRole: 'clinic_manager' },
      { patientId: 'PAT-1', newEmail: 'Sara@Gmail.com', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.newEmail).toBe('sara@gmail.com');
      expect(res.frappeUserMigrated).toBe(true);
      expect(res.preservedPrimaryCustomerEmail).toBe(false);
    }
    expect(deps.patientGateway.updatePatientEmailAndCustomer).toHaveBeenCalledWith(
      'PAT-1',
      'sara@gmail.com',
      'CUST-1'
    );
    expect(deps.customerGateway.updateCustomerEmail).toHaveBeenCalledWith('CUST-1', 'sara@gmail.com');
    expect(deps.userGateway.renameFrappeUser).toHaveBeenCalledWith(
      '201012345678@portal.nutri-shift.com',
      'sara@gmail.com'
    );
  });

  it('detects orphan Gmail Customer lead conflict and returns structured merge metadata', async () => {
    const deps = createDeps();
    vi.mocked(deps.patientGateway.findPatientByCode).mockResolvedValueOnce({
      name: 'PAT-1',
      patient_name: 'Sara',
      email: '201012345678@portal.nutri-shift.com',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'free',
    });
    vi.mocked(deps.customerGateway.findCustomerByIdentifier).mockResolvedValueOnce({
      name: 'CUST-ORPHAN-GMAIL',
      customer_name: 'Sara Google',
      email_id: 'sara@gmail.com',
    });
    vi.mocked(deps.patientGateway.findPatientsByCustomer).mockResolvedValueOnce([]);

    const res = await linkPatientEmailByStaff(
      { email: 'admin@clinic.com', staffRole: 'admin' },
      { patientId: 'PAT-1', newEmail: 'sara@gmail.com', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('EMAIL_OWNED_BY_ORPHAN_CUSTOMER');
      expect(res.conflict).toEqual({
        kind: 'orphan_customer',
        email: 'sara@gmail.com',
        conflictCustomerId: 'CUST-ORPHAN-GMAIL',
        conflictCustomerName: 'Sara Google',
      });
    }
  });

  it('preserves shared family Customer.email_id when linking email for a Child dependent', async () => {
    const deps = createDeps();
    vi.mocked(deps.patientGateway.findPatientByCode).mockResolvedValueOnce({
      name: 'PAT-CHILD',
      patient_name: 'Child',
      email: '201000000002@portal.nutri-shift.com',
      customer: 'CUST-FAMILY',
      custom_family_role: 'Child',
      status: 'Active',
      custom_subscription_tier: 'free',
    });
    vi.mocked(deps.customerGateway.getCustomerById).mockResolvedValueOnce({
      name: 'CUST-FAMILY',
      customer_name: 'Parent',
      email_id: 'parent@gmail.com',
    });
    vi.mocked(deps.patientGateway.findPatientsByCustomer).mockResolvedValueOnce([
      { name: 'PAT-PARENT', patient_name: 'Parent', status: 'Active', custom_subscription_tier: 'free' },
      { name: 'PAT-CHILD', patient_name: 'Child', status: 'Active', custom_subscription_tier: 'free' },
    ]);

    const res = await linkPatientEmailByStaff(
      { email: 'admin@clinic.com', staffRole: 'admin' },
      { patientId: 'PAT-CHILD', newEmail: 'child@gmail.com', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.preservedPrimaryCustomerEmail).toBe(true);
    }
    expect(deps.customerGateway.updateCustomerEmail).not.toHaveBeenCalled();
  });
});
