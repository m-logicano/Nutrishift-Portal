import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  checkRegistrationConflicts,
  type RegistrationConflictDeps,
} from '../check-registration-conflicts.service';

function createMockDeps(): RegistrationConflictDeps {
  return {
    getUserWithRoles: vi.fn().mockResolvedValue(null),
    resolveByIdentifier: vi.fn().mockResolvedValue({ customer: null, patient: null }),
    findPatientsByPhone: vi.fn().mockResolvedValue([]),
  };
}

describe('checkRegistrationConflicts (Pre-Registration Security & Duplicate Guard)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows a brand-new Phone + Password registration with no existing records', async () => {
    const deps = createMockDeps();
    const res = await checkRegistrationConflicts(
      { phone: '+201012345678', locale: 'en' },
      deps
    );
    expect(res).toEqual({ ok: true });
  });

  it('blocks unverified signup when email already belongs to a clinic Patient (prevents PHI takeover)', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.resolveByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-001', customer_name: 'Sara', email_id: 'sara@gmail.com' },
      patient: {
        name: 'PAT-001',
        patient_name: 'Sara',
        email: 'sara@gmail.com',
        status: 'Active',
        custom_subscription_tier: 'free',
      },
    });

    const res = await checkRegistrationConflicts(
      { email: 'sara@gmail.com', phone: '+201012345678', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(409);
      expect(res.code).toBe('EXISTING_CLINIC_EMAIL');
      expect(res.error).toContain('Google');
    }
  });

  it('returns EXISTING_CLINIC_PHONE_CLAIMABLE when phone belongs to 1 reception-created clinic Patient', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-WALKIN-1',
        patient_name: 'Walk-in Patient',
        mobile: '+201012345678',
        email: '201012345678@portal.nutri-shift.com',
        status: 'Active',
        custom_subscription_tier: 'free',
      },
    ]);

    const res = await checkRegistrationConflicts(
      { phone: '01012345678', locale: 'ar' },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(409);
      expect(res.code).toBe('EXISTING_CLINIC_PHONE_CLAIMABLE');
    }
  });

  it('returns non-claimable EXISTING_CLINIC_PHONE when phone is shared by multiple family Patients', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.findPatientsByPhone).mockResolvedValueOnce([
      { name: 'PAT-MOM', patient_name: 'Mom', status: 'Active', custom_subscription_tier: 'free' },
      { name: 'PAT-CHILD', patient_name: 'Child', status: 'Active', custom_subscription_tier: 'free' },
    ]);

    const res = await checkRegistrationConflicts(
      { phone: '01012345678', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(409);
      expect(res.code).toBe('EXISTING_CLINIC_PHONE');
    }
  });

  it('returns 409 PHONE_ALREADY_REGISTERED when synthetic Frappe User already exists', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.getUserWithRoles).mockResolvedValueOnce({
      name: '201012345678@portal.nutri-shift.com',
      email: '201012345678@portal.nutri-shift.com',
      fullName: 'Sara',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });

    const res = await checkRegistrationConflicts(
      { phone: '+201012345678', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(409);
      expect(res.code).toBe('PHONE_ALREADY_REGISTERED');
    }
  });

  it('returns 403 ACCOUNT_DISABLED when matching clinic patient is Disabled', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-OFF',
        patient_name: 'Disabled User',
        mobile: '+201099998888',
        status: 'Disabled',
        custom_subscription_tier: 'free',
      },
    ]);

    const res = await checkRegistrationConflicts(
      { phone: '+201099998888', locale: 'en' },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(403);
      expect(res.code).toBe('ACCOUNT_DISABLED');
    }
  });
});
