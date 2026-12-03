import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getPortalProfileSnapshot,
  updatePortalProfile,
  type PortalProfileServiceDeps,
} from '../portal-profile.service';

function makeMockDeps(overrides: Partial<PortalProfileServiceDeps> = {}): PortalProfileServiceDeps {
  return {
    patientGateway: {
      findPatientByCode: vi.fn().mockResolvedValue(null),
      updatePatientDemographics: vi.fn().mockResolvedValue({
        name: 'PAT-2026-00001',
        patient_name: 'سارة أحمد',
        status: 'Active',
        custom_subscription_tier: 'free',
      }),
    },
    customerGateway: {
      getCustomerById: vi.fn().mockResolvedValue({
        name: 'CUST-001',
        customer_name: 'سارة أحمد',
        email_id: 'sara@example.com',
        mobile_no: '+201012345678',
        territory: 'Egypt',
      }),
      findCustomerByIdentifier: vi.fn().mockResolvedValue(null),
      updateCustomerProfile: vi.fn().mockResolvedValue({
        name: 'CUST-001',
        customer_name: 'سارة أحمد',
        email_id: 'sara@example.com',
        mobile_no: '+201012345678',
      }),
    },
    addressGateway: {
      findPrimaryAddressForEntity: vi.fn().mockResolvedValue({
        name: 'سارة أحمد - Home-Personal',
        address_title: 'سارة أحمد - Home',
        address_line1: '10 شارع النيل',
        city: 'المعادي',
        state: 'القاهرة',
        country: 'Egypt',
        phone: '+201012345678',
        is_primary_address: 1,
      }),
      upsertPrimaryAddress: vi.fn().mockResolvedValue('سارة أحمد - Home-Personal'),
    },
    userGateway: {
      getUserByEmail: vi.fn().mockResolvedValue({
        name: 'sara@example.com',
        email: 'sara@example.com',
        first_name: 'سارة أحمد',
      }),
      updateUserDisplayName: vi.fn().mockResolvedValue({
        name: 'sara@example.com',
        first_name: 'سارة محمد',
      }),
      verifyCurrentPassword: vi.fn().mockResolvedValue(true),
      updateUserPassword: vi.fn().mockResolvedValue({ name: 'sara@example.com' }),
    },
    syncGhostName: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe('portal-profile.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hydrates Customer-only snapshot with primary Address without creating a Patient', async () => {
    const deps = makeMockDeps();

    const snapshot = await getPortalProfileSnapshot(
      { email: 'sara@example.com', name: 'سارة أحمد', customerId: 'CUST-001' },
      deps
    );

    expect(snapshot.kind).toBe('customer');
    expect(snapshot.patientId).toBeNull();
    expect(snapshot.customerId).toBe('CUST-001');
    expect(snapshot.governorate).toBe('القاهرة');
    expect(snapshot.city).toBe('المعادي');
    expect(snapshot.addressDocName).toBe('سارة أحمد - Home-Personal');
    expect(deps.patientGateway.findPatientByCode).not.toHaveBeenCalled();
  });

  it('hydrates Patient snapshot with demographics and clinical identifiers', async () => {
    const deps = makeMockDeps({
      patientGateway: {
        findPatientByCode: vi.fn().mockResolvedValue({
          name: 'PAT-2026-00001',
          patient_name: 'سارة أحمد',
          customer: 'CUST-001',
          mobile: '+201012345678',
          email: 'sara@example.com',
          sex: 'Female',
          dob: '1993-04-10',
          blood_group: 'O+',
          country: 'Saudi Arabia',
          marital_status: 'Married',
          occupation: 'طبيبة',
          status: 'Active',
          custom_subscription_tier: 'vip',
        }),
        updatePatientDemographics: vi.fn(),
      },
      addressGateway: {
        findPrimaryAddressForEntity: vi.fn().mockResolvedValue(null),
        upsertPrimaryAddress: vi.fn(),
      },
    });

    const snapshot = await getPortalProfileSnapshot(
      { email: 'sara@example.com', patientId: 'PAT-2026-00001' },
      deps
    );

    expect(snapshot.kind).toBe('patient');
    expect(snapshot.patientId).toBe('PAT-2026-00001');
    expect(snapshot.countryCode).toBe('SA');
    expect(snapshot.bloodGroup).toBe('O+');
    expect(snapshot.maritalStatus).toBe('Married');
    expect(snapshot.occupation).toBe('طبيبة');
  });

  it('updates Customer, User, and existing primary Address for Customer-only account without touching Patient', async () => {
    const deps = makeMockDeps();

    const result = await updatePortalProfile(
      { email: 'sara@example.com', customerId: 'CUST-001' },
      {
        fullName: 'سارة محمد',
        mobile: '01099887766',
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
        governorate: 'الجيزة',
        city: 'الشيخ زايد',
        addressLine1: 'الحي الرابع',
        dob: '',
        sex: undefined,
        bloodGroup: '',
        maritalStatus: '',
        occupation: '',
      },
      deps
    );

    expect(deps.customerGateway.updateCustomerProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'CUST-001',
        customerName: 'سارة محمد',
        territory: 'Egypt',
      })
    );
    expect(deps.patientGateway.updatePatientDemographics).not.toHaveBeenCalled();
    expect(deps.userGateway.updateUserDisplayName).toHaveBeenCalledWith(
      'sara@example.com',
      'سارة محمد'
    );
    expect(deps.addressGateway.upsertPrimaryAddress).toHaveBeenCalledWith(
      expect.objectContaining({
        existingAddressName: 'سارة أحمد - Home-Personal',
        state: 'الجيزة',
        city: 'الشيخ زايد',
      })
    );
    expect(result.syncReport).toEqual({
      customer: 'synced',
      patient: 'skipped',
      frappeUser: 'synced',
      address: 'synced',
      ghostMember: 'synced',
    });
  });

  it('fails loud when a mandatory ERPNext target throws during update', async () => {
    const deps = makeMockDeps({
      customerGateway: {
        getCustomerById: vi.fn().mockResolvedValue({
          name: 'CUST-001',
          customer_name: 'سارة أحمد',
          email_id: 'sara@example.com',
        }),
        findCustomerByIdentifier: vi.fn(),
        updateCustomerProfile: vi.fn().mockRejectedValue(new Error('ERPNext 503 Unavailable')),
      },
    });

    await expect(
      updatePortalProfile(
        { email: 'sara@example.com', customerId: 'CUST-001' },
        {
          fullName: 'سارة محمد',
          mobile: '01099887766',
          phoneCountry: 'eg',
          country: 'Egypt',
          countryCode: 'EG',
          governorate: '',
          city: '',
          addressLine1: '',
          dob: '',
          bloodGroup: '',
          maritalStatus: '',
          occupation: '',
        },
        deps
      )
    ).rejects.toThrow('ERPNext 503 Unavailable');
  });

  it('triggers patient.updated external sync when an active Patient profile is updated', async () => {
    const syncExternalPatient = vi.fn().mockResolvedValue(null);
    const deps = makeMockDeps({
      patientGateway: {
        findPatientByCode: vi.fn().mockResolvedValue({
          name: 'PAT-2026-00001',
          patient_name: 'سارة محمد',
          customer: 'CUST-001',
          mobile: '+201099887766',
          email: 'sara@example.com',
          sex: 'Female',
          dob: '1993-04-10',
          country: 'Egypt',
          status: 'Active',
        }),
        updatePatientDemographics: vi.fn().mockResolvedValue({
          name: 'PAT-2026-00001',
          patient_name: 'سارة محمد',
          status: 'Active',
        }),
      },
      syncExternalPatient,
    });

    await updatePortalProfile(
      { email: 'sara@example.com', customerId: 'CUST-001', patientId: 'PAT-2026-00001' },
      {
        fullName: 'سارة محمد',
        mobile: '01099887766',
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
        governorate: 'الجيزة',
        city: 'الشيخ زايد',
        addressLine1: 'الحي الرابع',
        dob: '1993-04-10',
        sex: 'Female',
        bloodGroup: '',
        maritalStatus: '',
        occupation: '',
      },
      deps
    );

    expect(syncExternalPatient).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'PAT-2026-00001',
        customerId: 'CUST-001',
        eventType: 'patient.updated',
        fullName: 'سارة محمد',
      })
    );
  });
});
