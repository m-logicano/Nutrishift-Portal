import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockAuth, mockCheckRateLimit, mockRevalidateTag, mockRevalidatePath } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCheckRateLimit: vi.fn(),
  mockRevalidateTag: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth: mockAuth }));
vi.mock('@/lib/redis/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('next/cache', () => ({
  revalidateTag: mockRevalidateTag,
  revalidatePath: mockRevalidatePath,
}));

import {
  updatePortalProfileAction,
  changePortalPasswordAction,
} from '@/actions/portal-profile';
import type { PortalProfileServiceDeps } from '../portal-profile.service';

function makeDeps(): PortalProfileServiceDeps {
  return {
    patientGateway: {
      findPatientByCode: vi.fn().mockResolvedValue({
        name: 'PAT-2026-00001',
        patient_name: 'سارة أحمد',
        customer: 'CUST-001',
        email: 'sara@example.com',
        status: 'Active',
        custom_subscription_tier: 'free',
      }),
      updatePatientDemographics: vi.fn().mockResolvedValue({
        name: 'PAT-2026-00001',
        patient_name: 'سارة محمد',
        status: 'Active',
        custom_subscription_tier: 'free',
      }),
    },
    customerGateway: {
      getCustomerById: vi.fn().mockResolvedValue({
        name: 'CUST-001',
        customer_name: 'سارة أحمد',
        email_id: 'sara@example.com',
      }),
      findCustomerByIdentifier: vi.fn().mockResolvedValue(null),
      updateCustomerProfile: vi.fn().mockResolvedValue({
        name: 'CUST-001',
        customer_name: 'سارة محمد',
        email_id: 'sara@example.com',
      }),
    },
    addressGateway: {
      findPrimaryAddressForEntity: vi.fn().mockResolvedValue(null),
      upsertPrimaryAddress: vi.fn().mockResolvedValue('ADDR-001'),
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
  };
}

describe('portal-profile Server Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, resetInSeconds: 0 });
  });

  it('rejects unauthenticated updatePortalProfileAction calls loudly', async () => {
    mockAuth.mockResolvedValueOnce(null);

    const res = await updatePortalProfileAction(
      {
        fullName: 'Sara Ali',
        mobile: '01012345678',
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
      },
      'en',
      makeDeps()
    );

    expect(res.success).toBe(false);
    expect(res.error).toContain('sign in');
  });

  it('enforces session-derived identity and invalidates caches on update', async () => {
    mockAuth.mockResolvedValueOnce({
      user: {
        email: 'sara@example.com',
        name: 'سارة أحمد',
        customer_id: 'CUST-001',
        patient_id: 'PAT-2026-00001',
      },
    });
    const deps = makeDeps();

    const res = await updatePortalProfileAction(
      {
        fullName: 'سارة محمد',
        mobile: '01012345678',
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
        governorate: 'القاهرة',
        city: 'المعادي',
        addressLine1: 'شارع 9',
        dob: '1993-04-10',
        sex: 'Female',
        bloodGroup: 'A+',
        maritalStatus: 'Married',
        occupation: 'مهندسة',
      },
      'ar',
      deps
    );

    expect(res.success).toBe(true);
    expect(deps.patientGateway.findPatientByCode).toHaveBeenCalledWith('PAT-2026-00001');
    expect(mockRevalidateTag).toHaveBeenCalledWith('patient-PAT-2026-00001', { expire: 0 });
    expect(mockRevalidateTag).toHaveBeenCalledWith('customer-sara@example.com', { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith('/');
  });

  it('returns fieldErrors for invalid phone input', async () => {
    mockAuth.mockResolvedValueOnce({
      user: {
        email: 'sara@example.com',
        name: 'Sara',
        customer_id: 'CUST-001',
      },
    });

    const res = await updatePortalProfileAction(
      {
        fullName: 'Sara',
        mobile: '123',
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
      },
      'en',
      makeDeps()
    );

    expect(res.success).toBe(false);
    expect(res.fieldErrors?.mobile).toBeTruthy();
  });

  it('blocks password change when rate-limited', async () => {
    mockAuth.mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    });
    mockCheckRateLimit.mockResolvedValueOnce({ allowed: false, resetInSeconds: 300 });

    const res = await changePortalPasswordAction(
      {
        currentPassword: 'OldPassword9!',
        newPassword: 'NewPassword9!',
        confirmPassword: 'NewPassword9!',
      },
      'en'
    );

    expect(res.success).toBe(false);
    expect(res.error).toContain('5 minute');
  });

  it('rejects wrong currentPassword without calling updateUserPassword', async () => {
    mockAuth.mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    });
    const userGateway = {
      verifyCurrentPassword: vi.fn().mockResolvedValue(false),
      updateUserPassword: vi.fn(),
    };

    const res = await changePortalPasswordAction(
      {
        currentPassword: 'WrongEmerald#2026',
        newPassword: 'EmeraldCare#20269',
        confirmPassword: 'EmeraldCare#20269',
      },
      'en',
      userGateway
    );

    expect(res.success).toBe(false);
    expect(res.fieldErrors?.currentPassword).toBeTruthy();
    expect(userGateway.updateUserPassword).not.toHaveBeenCalled();
  });

  it('updates Frappe User password when currentPassword verifies', async () => {
    mockAuth.mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    });
    const userGateway = {
      verifyCurrentPassword: vi.fn().mockResolvedValue(true),
      updateUserPassword: vi.fn().mockResolvedValue({ name: 'sara@example.com' }),
    };

    const res = await changePortalPasswordAction(
      {
        currentPassword: 'OldEmerald#2026',
        newPassword: 'EmeraldCare#20269',
        confirmPassword: 'EmeraldCare#20269',
      },
      'en',
      userGateway
    );

    expect(res.success).toBe(true);
    expect(userGateway.updateUserPassword).toHaveBeenCalledWith(
      'sara@example.com',
      'EmeraldCare#20269'
    );
  });
});
