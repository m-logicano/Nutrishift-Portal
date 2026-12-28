import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  executeAccountMergeByStaff,
  getAccountMergePreflight,
  type AccountMergeDeps,
} from '../merge-patients.service';
import { PatientStatusForbiddenError } from '../admin-edit-patient.service';

function createDeps(): AccountMergeDeps {
  return {
    patientGateway: {
      findPatientByCode: vi.fn(),
      findPatientsByCustomer: vi.fn().mockResolvedValue([]),
      updatePatientEmailAndCustomer: vi.fn().mockResolvedValue({}),
      updatePatientIdentity: vi.fn().mockResolvedValue({}),
    },
    customerGateway: {
      getCustomerById: vi.fn(),
      createCustomer: vi.fn(),
      updateCustomerEmail: vi.fn().mockResolvedValue({}),
      updateCustomerPhone: vi.fn().mockResolvedValue({}),
    },
    userGateway: {
      getUserWithRoles: vi.fn().mockResolvedValue(null),
      renameFrappeUser: vi.fn().mockResolvedValue('sara@gmail.com'),
      updateFrappeUser: vi.fn().mockResolvedValue({}),
    },
    mergeGateway: {
      countLinkedRecords: vi.fn().mockResolvedValue({
        appointments: 2,
        vitals: 1,
        invoices: 1,
        subscriptions: 0,
        files: 0,
      }),
      mergeOrArchivePatient: vi.fn().mockResolvedValue({ disposition: 'hard_merged' }),
      mergeOrArchiveCustomer: vi.fn().mockResolvedValue({ disposition: 'hard_merged' }),
    },
    countLocalLinks: vi.fn().mockResolvedValue({
      total: 3,
      counts: { assessments: 2, inbodyAndReports: 1, investigations: 0, externalLinks: 0 },
    }),
    transferLocalRecords: vi.fn().mockResolvedValue({
      rowsUpdatedByTable: { patient_assessments: 2, service_reports: 1 },
      rowsDedupedByTable: {},
      totalUpdated: 3,
      totalDeduped: 0,
    }),
    setPortalRevocation: vi.fn().mockResolvedValue(undefined),
    logAuditFn: vi.fn().mockResolvedValue(undefined),
    recordSecurityAudit: vi.fn().mockResolvedValue(undefined),
  };
}

describe('merge-patients.service (Absorb Lead & Merge Duplicate Patients)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('forbids non-manager staff from executing a merge', async () => {
    const deps = createDeps();
    await expect(
      executeAccountMergeByStaff(
        { email: 'rec@clinic.com', staffRole: 'receptionist' },
        {
          mode: 'absorb_lead',
          targetPatientId: 'PAT-1',
          sourceCustomerId: 'CUST-ORPHAN',
          keepEmailChoice: 'source',
        },
        deps
      )
    ).rejects.toThrow(PatientStatusForbiddenError);
  });

  it('Scenario A: absorbs an orphan Gmail Lead Customer into an existing clinic Patient', async () => {
    const deps = createDeps();
    vi.mocked(deps.patientGateway.findPatientByCode).mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Sara',
      email: '201012345678@portal.nutri-shift.com',
      mobile: '+201012345678',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'free',
    });
    vi.mocked(deps.customerGateway.getCustomerById).mockImplementation(async (id) => {
      if (id === 'CUST-ORPHAN') {
        return { name: 'CUST-ORPHAN', customer_name: 'Sara Gmail', email_id: 'sara@gmail.com' };
      }
      return {
        name: 'CUST-1',
        customer_name: 'Sara',
        email_id: '201012345678@portal.nutri-shift.com',
      };
    });
    vi.mocked(deps.patientGateway.findPatientsByCustomer).mockResolvedValue([]);

    const result = await executeAccountMergeByStaff(
      { email: 'mgr@clinic.com', staffRole: 'clinic_manager' },
      {
        mode: 'absorb_lead',
        targetPatientId: 'PAT-1',
        sourceCustomerId: 'CUST-ORPHAN',
        keepEmailChoice: 'source',
      },
      deps
    );

    expect(result.targetPatientId).toBe('PAT-1');
    expect(result.winningEmail).toBe('sara@gmail.com');
    expect(result.customerDisposition).toBe('hard_merged');
    expect(deps.mergeGateway.mergeOrArchiveCustomer).toHaveBeenCalledWith('CUST-ORPHAN', 'CUST-1');
    expect(deps.patientGateway.updatePatientEmailAndCustomer).toHaveBeenCalledWith(
      'PAT-1',
      'sara@gmail.com',
      'CUST-1'
    );
    expect(deps.customerGateway.updateCustomerEmail).toHaveBeenCalledWith('CUST-1', 'sara@gmail.com');
    expect(deps.setPortalRevocation).toHaveBeenCalledWith(
      ['PAT-1', 'CUST-1', 'sara@gmail.com'],
      false
    );
  });

  it('Scenario B: merges duplicate Patient into Primary Patient with fallback archive disposition', async () => {
    const deps = createDeps();
    vi.mocked(deps.patientGateway.findPatientByCode).mockImplementation(async (id) => {
      if (id === 'PAT-PRIMARY') {
        return {
          name: 'PAT-PRIMARY',
          patient_name: 'Sara Primary',
          email: '201012345678@portal.nutri-shift.com',
          mobile: '+201012345678',
          customer: 'CUST-PRIMARY',
          status: 'Active',
          custom_subscription_tier: 'vip',
        };
      }
      return {
        name: 'PAT-DUP',
        patient_name: 'Sara Dup',
        email: 'sara@gmail.com',
        mobile: '+201012345678',
        customer: 'CUST-DUP',
        status: 'Active',
        custom_subscription_tier: 'free',
      };
    });
    vi.mocked(deps.customerGateway.getCustomerById).mockResolvedValue({
      name: 'CUST-PRIMARY',
      customer_name: 'Sara Primary',
      email_id: '201012345678@portal.nutri-shift.com',
    });
    vi.mocked(deps.mergeGateway.mergeOrArchivePatient).mockResolvedValueOnce({
      disposition: 'disabled_archived',
      note: 'Fallback archive applied',
    });
    vi.mocked(deps.mergeGateway.mergeOrArchiveCustomer).mockResolvedValueOnce({
      disposition: 'deleted',
    });

    const result = await executeAccountMergeByStaff(
      { email: 'admin@clinic.com', staffRole: 'admin' },
      {
        mode: 'merge_patients',
        targetPatientId: 'PAT-PRIMARY',
        sourcePatientId: 'PAT-DUP',
        keepEmailChoice: 'source',
        keepPhoneChoice: 'target',
      },
      deps
    );

    expect(result.patientDisposition).toBe('disabled_archived');
    expect(result.customerDisposition).toBe('deleted');
    expect(result.winningEmail).toBe('sara@gmail.com');
    expect(deps.transferLocalRecords).toHaveBeenCalledWith({
      sourcePatientId: 'PAT-DUP',
      targetPatientId: 'PAT-PRIMARY',
      sourceCustomerId: 'CUST-DUP',
      targetCustomerId: 'CUST-PRIMARY',
    });
    expect(deps.setPortalRevocation).toHaveBeenCalledWith(
      ['PAT-DUP', '201012345678@portal.nutri-shift.com'],
      true
    );
  });

  it('preflight adds a blocker when attempting to merge a patient into itself', async () => {
    const deps = createDeps();
    vi.mocked(deps.patientGateway.findPatientByCode).mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Sara',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    const preflight = await getAccountMergePreflight(
      { mode: 'merge_patients', targetPatientId: 'PAT-1', sourcePatientId: 'PAT-1' },
      deps
    );
    expect(preflight.blockers.length).toBeGreaterThan(0);
  });
});
