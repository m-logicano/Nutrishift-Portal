import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { listPatients, searchPatients, searchFamilyAccounts } from '../patient-directory';

describe('patient-directory queries & fail-loud error handling', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('listPatients includes custom_subscription_tier in requested fields and preserves returned tier', async () => {
    let patientListEndpoint = '';
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('frappe.client.get_count')) {
        return 1 as never;
      }
      patientListEndpoint = endpoint;
      return [
        {
          name: 'PAT-2026-00003',
          patient_name: 'mdi bridge',
          email: 'mdibridge1@gmail.com',
          mobile: '01012345678',
          customer: 'mdi bridge',
          status: 'Active',
          custom_subscription_tier: 'vip',
        },
      ] as never;
    });

    const result = await listPatients({ page: 0, pageSize: 20 });

    expect(decodeURIComponent(patientListEndpoint)).toContain('custom_subscription_tier');
    expect(decodeURIComponent(patientListEndpoint)).not.toContain('custom_subscription_expires_at');
    expect(result.patients).toHaveLength(1);
    expect(result.patients[0].custom_subscription_tier).toBe('vip');
    expect(result.total).toBe(1);
  });

  it('listPatients throws loudly when ERPNext returns HTTP 417', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient', 'Field not permitted in query: custom_subscription_tier')
    );

    await expect(listPatients({ tier: 'free' })).rejects.toThrow(ERPNextApiError);
  });

  it('searchPatients throws loudly for both empty recent query and keyword search on API failure', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/Patient', 'Database unavailable')
    );
    await expect(searchPatients('', 5)).rejects.toThrow(ERPNextApiError);

    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient', 'Invalid filter')
    );
    await expect(searchPatients('mdi', 10)).rejects.toThrow(ERPNextApiError);
  });

  it('searchFamilyAccounts throws loudly when Customer or Patient lookup fails', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/Customer', 'Server Error')
    );
    await expect(searchFamilyAccounts('mdi', 8)).rejects.toThrow(ERPNextApiError);

    vi.spyOn(erpnext, 'get')
      .mockResolvedValueOnce([
        { name: 'PAT-2026-00003', patient_name: 'mdi bridge', customer: 'mdi bridge' },
      ] as never)
      .mockRejectedValueOnce(
        new ERPNextApiError(417, '/api/resource/Patient', 'Field not permitted: custom_family_role')
      );
    await expect(searchFamilyAccounts('mdi', 8)).rejects.toThrow(ERPNextApiError);
  });
});
