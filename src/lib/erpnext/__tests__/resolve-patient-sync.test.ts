import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { resolvePatientByIdentifier, syncMemberWithERPNext } from '../services';

describe('resolvePatientByIdentifier & syncMemberWithERPNext', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('queries Customer->Patient without dead primary_healthcare_practitioner and requests custom fields ordered by creation asc', async () => {
    const requestedEndpoints: string[] = [];
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      requestedEndpoints.push(endpoint);
      if (endpoint.startsWith('/api/resource/Customer?')) {
        return [
          {
            name: 'mdi bridge',
            customer_name: 'mdi bridge',
            email_id: 'mdibridge1@gmail.com',
            mobile_no: '01012345678',
          },
        ] as never;
      }
      return [
        {
          name: 'PAT-2026-00003',
          patient_name: 'mdi bridge',
          customer: 'mdi bridge',
          email: 'mdibridge1@gmail.com',
          status: 'Active',
          custom_subscription_tier: 'vip',
          custom_family_role: 'Primary Account Holder',
          creation: '2026-11-12 01:00:00',
        },
      ] as never;
    });

    const result = await resolvePatientByIdentifier('mdibridge1@gmail.com');

    expect(result.customer?.name).toBe('mdi bridge');
    expect(result.patient?.name).toBe('PAT-2026-00003');
    expect(result.patient?.custom_subscription_tier).toBe('vip');

    const patientQuery = requestedEndpoints.find((ep) => ep.startsWith('/api/resource/Patient?'));
    expect(patientQuery).toBeDefined();
    expect(patientQuery).not.toContain('primary_healthcare_practitioner');
    expect(patientQuery).toContain('custom_subscription_tier');
    expect(patientQuery).toContain('custom_family_role');
    expect(patientQuery).toContain('custom_primary_patient');
    expect(patientQuery).toContain('order_by=creation%20asc');
  });

  it('queries direct Patient by phone without dead fields and includes custom tier/family fields', async () => {
    const requestedEndpoints: string[] = [];
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      requestedEndpoints.push(endpoint);
      if (endpoint.startsWith('/api/resource/Customer?')) {
        return [] as never;
      }
      return [
        {
          name: 'PAT-2026-00004',
          patient_name: 'Mariam Hassan',
          mobile: '01098765432',
          status: 'Active',
          custom_subscription_tier: 'starter',
          custom_family_role: 'Primary Account Holder',
        },
      ] as never;
    });

    const result = await resolvePatientByIdentifier('01098765432');

    expect(result.patient?.name).toBe('PAT-2026-00004');
    const patientQuery = requestedEndpoints.find((ep) => ep.startsWith('/api/resource/Patient?'));
    expect(patientQuery).not.toContain('primary_healthcare_practitioner');
    expect(patientQuery).toContain('custom_subscription_tier');
    expect(patientQuery).toContain('custom_family_role');
    expect(patientQuery).toContain('custom_primary_patient');
  });

  it('deterministically selects exact email match or Primary Account Holder when Customer has multiple Patients', async () => {
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/api/resource/Customer?')) {
        return [
          {
            name: 'Family Holder',
            customer_name: 'Family Holder',
            email_id: 'holder@nutri-shift.com',
          },
        ] as never;
      }
      return [
        {
          name: 'PAT-2026-00010',
          patient_name: 'Dependent Child',
          customer: 'Family Holder',
          email: 'child@nutri-shift.com',
          custom_family_role: 'Child',
          custom_primary_patient: 'PAT-2026-00009',
          status: 'Active',
        },
        {
          name: 'PAT-2026-00009',
          patient_name: 'Primary Holder',
          customer: 'Family Holder',
          email: 'holder@nutri-shift.com',
          custom_family_role: 'Primary Account Holder',
          status: 'Active',
        },
      ] as never;
    });

    const result = await resolvePatientByIdentifier('holder@nutri-shift.com');
    expect(result.patient?.name).toBe('PAT-2026-00009');
  });

  it('prefers Primary Account Holder over Child on phone/customer resolution when no email matches', async () => {
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/api/resource/Customer?')) {
        return [
          {
            name: 'Family Holder',
            customer_name: 'Family Holder',
            mobile_no: '01055556666',
          },
        ] as never;
      }
      return [
        {
          name: 'PAT-2026-00011',
          patient_name: 'Spouse',
          customer: 'Family Holder',
          custom_family_role: 'Spouse',
          status: 'Active',
        },
        {
          name: 'PAT-2026-00012',
          patient_name: 'Primary Holder',
          customer: 'Family Holder',
          custom_family_role: 'Primary Account Holder',
          status: 'Active',
        },
      ] as never;
    });

    const result = await resolvePatientByIdentifier('01055556666');
    expect(result.patient?.name).toBe('PAT-2026-00012');
  });

  it('fails loudly when ERPNext returns HTTP 417 instead of silently returning null pair', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient', 'DataError: Field not permitted in query: custom_subscription_tier')
    );

    await expect(resolvePatientByIdentifier('mdibridge1@gmail.com')).rejects.toThrow(ERPNextApiError);
  });

  it('syncMemberWithERPNext passes { skipCache: true } (revalidate: 0) and does not duplicate on API failure', async () => {
    const cacheOpts: Array<unknown> = [];
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string, _schema, cache) => {
      cacheOpts.push(cache);
      if (endpoint.startsWith('/api/resource/Customer?')) {
        return [
          {
            name: 'mdi bridge',
            customer_name: 'mdi bridge',
            email_id: 'mdibridge1@gmail.com',
          },
        ] as never;
      }
      return [
        {
          name: 'PAT-2026-00003',
          patient_name: 'mdi bridge',
          customer: 'mdi bridge',
          email: 'mdibridge1@gmail.com',
          status: 'Active',
          custom_subscription_tier: 'vip',
        },
      ] as never;
    });
    const postSpy = vi.spyOn(erpnext, 'post');

    const synced = await syncMemberWithERPNext({
      name: 'mdi bridge',
      email: 'mdibridge1@gmail.com',
    });

    expect(synced.customer?.name).toBe('mdi bridge');
    expect(synced.patient?.name).toBe('PAT-2026-00003');
    expect(postSpy).not.toHaveBeenCalled();
    expect(cacheOpts.length).toBeGreaterThanOrEqual(2);
    for (const opt of cacheOpts) {
      expect(opt).toMatchObject({ revalidate: 0 });
    }
  });
});
