import { describe, expect, it, vi } from 'vitest';
import type { PatientDoc } from '@/lib/erpnext/types';
import { PatientHasLinkedRecordsError } from '../../infrastructure/erpnext-patient.gateway';
import {
  deactivatePatientAccountByStaff,
  deletePatientByStaff,
  reactivatePatientAccountByStaff,
  type PatientLifecycleDeps,
} from '../patient-lifecycle.service';
import { PatientEditConflictError } from '../admin-edit-patient.service';

function makePatient(overrides: Partial<PatientDoc> = {}): PatientDoc {
  return {
    name: 'PAT-2026-00001',
    patient_name: 'Ahmed Ali',
    email: 'ahmed@example.com',
    mobile: '+201001234567',
    customer: 'CUST-0001',
    status: 'Active',
    custom_subscription_tier: 'free',
    modified: '2026-12-24 10:00:00.000000',
    ...overrides,
  };
}

function makeDeps(overrides: Partial<PatientLifecycleDeps> = {}): PatientLifecycleDeps {
  return {
    patientGateway: {
      findPatientByCode: vi.fn().mockResolvedValue(makePatient()),
      findPatientsByCustomer: vi.fn().mockResolvedValue([makePatient()]),
      updatePatientStatus: vi.fn().mockResolvedValue(makePatient({ status: 'Disabled' })),
      deletePatient: vi.fn().mockResolvedValue(undefined),
    },
    customerGateway: {
      getCustomerById: vi.fn().mockResolvedValue({
        name: 'CUST-0001',
        customer_name: 'Ahmed Ali',
        disabled: 0,
      }),
      setCustomerDisabled: vi.fn().mockResolvedValue({
        name: 'CUST-0001',
        customer_name: 'Ahmed Ali',
        disabled: 1,
      }),
    },
    userGateway: {
      getUserWithRoles: vi.fn().mockResolvedValue({
        name: 'ahmed@example.com',
        email: 'ahmed@example.com',
        fullName: 'Ahmed Ali',
        enabled: true,
        userType: 'Website User',
        roles: ['Customer'],
      }),
      updateFrappeUser: vi.fn().mockResolvedValue({
        name: 'ahmed@example.com',
        email: 'ahmed@example.com',
        fullName: 'Ahmed Ali',
        enabled: false,
        userType: 'Website User',
        roles: ['Customer'],
      }),
    },
    getActiveSubscription: vi.fn().mockResolvedValue(null),
    getAppointments: vi.fn().mockResolvedValue([]),
    countLocalLinks: vi.fn().mockResolvedValue({
      total: 0,
      counts: { assessments: 0, inbodyAndReports: 0, investigations: 0, externalLinks: 0 },
    }),
    setPortalRevocation: vi.fn().mockResolvedValue(undefined),
    logAuditFn: vi.fn().mockResolvedValue(undefined),
    recordSecurityAudit: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const actor = { email: 'admin@nutri-shift.com', staffRole: 'admin' };

describe('patient-lifecycle.service', () => {
  it('deletes unlinked patient and records audit events', async () => {
    const deps = makeDeps();
    const res = await deletePatientByStaff(actor, { patientId: 'PAT-2026-00001' }, deps);

    expect(res).toEqual({ ok: true, patientId: 'PAT-2026-00001' });
    expect(deps.patientGateway.deletePatient).toHaveBeenCalledWith('PAT-2026-00001');
    expect(deps.setPortalRevocation).toHaveBeenCalledWith(['PAT-2026-00001'], false);
    expect(deps.logAuditFn).toHaveBeenCalledTimes(1);
    expect(deps.recordSecurityAudit).toHaveBeenCalledTimes(1);
  });

  it('blocks deletion when local MariaDB linked records exist without calling ERPNext delete', async () => {
    const deps = makeDeps({
      countLocalLinks: vi.fn().mockResolvedValue({
        total: 3,
        counts: { assessments: 2, inbodyAndReports: 1, investigations: 0, externalLinks: 0 },
      }),
    });

    const res = await deletePatientByStaff(actor, { patientId: 'PAT-2026-00001' }, deps);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('HAS_LINKED_RECORDS');
      expect(res.localLinks?.total).toBe(3);
    }
    expect(deps.patientGateway.deletePatient).not.toHaveBeenCalled();
  });

  it('returns HAS_LINKED_RECORDS when ERPNext throws LinkExistsError (417)', async () => {
    const deps = makeDeps();
    vi.mocked(deps.patientGateway.deletePatient).mockRejectedValueOnce(
      new PatientHasLinkedRecordsError('PAT-2026-00001', 'Linked with Patient Appointment')
    );

    const res = await deletePatientByStaff(actor, { patientId: 'PAT-2026-00001' }, deps);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('HAS_LINKED_RECORDS');
      expect(res.erpnextDetail).toContain('Patient Appointment');
    }
  });

  it('throws PatientEditConflictError when expectedModified does not match', async () => {
    const deps = makeDeps();
    await expect(
      deletePatientByStaff(
        actor,
        { patientId: 'PAT-2026-00001', expectedModified: '2026-01-01 00:00:00.000000' },
        deps
      )
    ).rejects.toBeInstanceOf(PatientEditConflictError);
  });

  it('deactivates in fail-safe order: Redis -> Frappe User -> Patient -> Customer', async () => {
    const callOrder: string[] = [];
    const deps = makeDeps({
      setPortalRevocation: vi.fn().mockImplementation(async () => {
        callOrder.push('redis');
      }),
      userGateway: {
        getUserWithRoles: vi.fn().mockResolvedValue({
          name: 'ahmed@example.com',
          email: 'ahmed@example.com',
          fullName: 'Ahmed Ali',
          enabled: true,
          userType: 'Website User',
          roles: ['Customer'],
        }),
        updateFrappeUser: vi.fn().mockImplementation(async () => {
          callOrder.push('user');
          return {
            name: 'ahmed@example.com',
            email: 'ahmed@example.com',
            fullName: 'Ahmed Ali',
            enabled: false,
            userType: 'Website User',
            roles: ['Customer'],
          };
        }),
      },
      patientGateway: {
        findPatientByCode: vi.fn().mockResolvedValue(makePatient()),
        findPatientsByCustomer: vi.fn().mockResolvedValue([makePatient()]),
        updatePatientStatus: vi.fn().mockImplementation(async () => {
          callOrder.push('patient');
          return makePatient({ status: 'Disabled' });
        }),
        deletePatient: vi.fn(),
      },
      customerGateway: {
        getCustomerById: vi.fn(),
        setCustomerDisabled: vi.fn().mockImplementation(async () => {
          callOrder.push('customer');
          return { name: 'CUST-0001', customer_name: 'Ahmed Ali', disabled: 1 };
        }),
      },
    });

    const outcome = await deactivatePatientAccountByStaff(
      actor,
      {
        patientId: 'PAT-2026-00001',
        disablePortalLogin: true,
        disableCustomerIfLastActive: true,
      },
      deps
    );

    expect(outcome.partialFailure).toBe(false);
    expect(callOrder).toEqual(['redis', 'user', 'patient', 'customer']);
    expect(deps.setPortalRevocation).toHaveBeenCalledWith(
      ['PAT-2026-00001', 'ahmed@example.com', 'CUST-0001'],
      true
    );
  });

  it('preserves shared Customer and shared login email when an active sibling exists', async () => {
    const dependent = makePatient({ name: 'PAT-2026-00002', email: 'family@example.com' });
    const primary = makePatient({ name: 'PAT-2026-00001', email: 'family@example.com', status: 'Active' });
    const deps = makeDeps({
      patientGateway: {
        findPatientByCode: vi.fn().mockResolvedValue(dependent),
        findPatientsByCustomer: vi.fn().mockResolvedValue([primary, dependent]),
        updatePatientStatus: vi.fn().mockResolvedValue({ ...dependent, status: 'Disabled' }),
        deletePatient: vi.fn(),
      },
    });

    const outcome = await deactivatePatientAccountByStaff(
      actor,
      {
        patientId: 'PAT-2026-00002',
        disablePortalLogin: true,
        disableCustomerIfLastActive: true,
      },
      deps
    );

    expect(outcome.targetResults.portalUser).toEqual({
      status: 'skipped',
      reason: 'shared_with_active_sibling',
    });
    expect(outcome.targetResults.customer).toEqual({
      status: 'skipped',
      reason: 'active_siblings_remain',
    });
    expect(deps.setPortalRevocation).toHaveBeenCalledWith(['PAT-2026-00002'], true);
    expect(deps.userGateway.updateFrappeUser).not.toHaveBeenCalled();
    expect(deps.customerGateway.setCustomerDisabled).not.toHaveBeenCalled();
  });

  it('never disables a Frappe System User / staff account', async () => {
    const deps = makeDeps({
      userGateway: {
        getUserWithRoles: vi.fn().mockResolvedValue({
          name: 'dr@nutri-shift.com',
          email: 'dr@nutri-shift.com',
          fullName: 'Dr. Sara',
          enabled: true,
          userType: 'System User',
          roles: ['Healthcare Practitioner'],
        }),
        updateFrappeUser: vi.fn(),
      },
    });

    const outcome = await deactivatePatientAccountByStaff(
      actor,
      {
        patientId: 'PAT-2026-00001',
        disablePortalLogin: true,
        disableCustomerIfLastActive: true,
      },
      deps
    );

    expect(outcome.targetResults.portalUser).toEqual({
      status: 'skipped',
      reason: 'staff_account_protected',
    });
    expect(deps.userGateway.updateFrappeUser).not.toHaveBeenCalled();
  });

  it('reports partialFailure loudly when a downstream step errors', async () => {
    const deps = makeDeps();
    vi.mocked(deps.customerGateway.setCustomerDisabled).mockRejectedValueOnce(
      new Error('ERPNext 503')
    );

    const outcome = await deactivatePatientAccountByStaff(
      actor,
      {
        patientId: 'PAT-2026-00001',
        disablePortalLogin: true,
        disableCustomerIfLastActive: true,
      },
      deps
    );

    expect(outcome.partialFailure).toBe(true);
    expect(outcome.targetResults.patient.status).toBe('succeeded');
    expect(outcome.targetResults.customer).toEqual({ status: 'failed', reason: 'ERPNext 503' });
  });

  it('reactivates Patient, Customer, Website User, and clears Redis revocation', async () => {
    const disabled = makePatient({ status: 'Disabled' });
    const deps = makeDeps({
      patientGateway: {
        findPatientByCode: vi.fn().mockResolvedValue(disabled),
        findPatientsByCustomer: vi.fn().mockResolvedValue([disabled]),
        updatePatientStatus: vi.fn().mockResolvedValue(makePatient({ status: 'Active' })),
        deletePatient: vi.fn(),
      },
      userGateway: {
        getUserWithRoles: vi.fn().mockResolvedValue({
          name: 'ahmed@example.com',
          email: 'ahmed@example.com',
          fullName: 'Ahmed Ali',
          enabled: false,
          userType: 'Website User',
          roles: ['Customer'],
        }),
        updateFrappeUser: vi.fn().mockResolvedValue({
          name: 'ahmed@example.com',
          email: 'ahmed@example.com',
          fullName: 'Ahmed Ali',
          enabled: true,
          userType: 'Website User',
          roles: ['Customer'],
        }),
      },
    });

    const outcome = await reactivatePatientAccountByStaff(
      actor,
      {
        patientId: 'PAT-2026-00001',
        reactivatePortalLogin: true,
        reactivateCustomer: true,
      },
      deps
    );

    expect(outcome.partialFailure).toBe(false);
    expect(deps.patientGateway.updatePatientStatus).toHaveBeenCalledWith('PAT-2026-00001', 'Active');
    expect(deps.customerGateway.setCustomerDisabled).toHaveBeenCalledWith('CUST-0001', false);
    expect(deps.userGateway.updateFrappeUser).toHaveBeenCalledWith('ahmed@example.com', {
      enabled: true,
    });
    expect(deps.setPortalRevocation).toHaveBeenCalledWith(
      ['PAT-2026-00001', 'ahmed@example.com', 'CUST-0001'],
      false
    );
  });
});
