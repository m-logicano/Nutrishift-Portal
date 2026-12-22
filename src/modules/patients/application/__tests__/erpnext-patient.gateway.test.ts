import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import {
  ERPNextPatientGateway,
  resetOptionalPatientFieldExclusions,
} from '../../infrastructure/erpnext-patient.gateway';

describe('ERPNextPatientGateway fail-loud behavior', () => {
  let gateway: ERPNextPatientGateway;

  beforeEach(() => {
    vi.restoreAllMocks();
    resetOptionalPatientFieldExclusions();
    gateway = new ERPNextPatientGateway();
  });

  it('findPatientByCode returns null ONLY when ERPNext returns 404', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(404, '/api/resource/Patient/PAT-99999', 'Not found')
    );

    const patient = await gateway.findPatientByCode('PAT-99999');
    expect(patient).toBeNull();
  });

  it('findPatientByCode throws loudly on HTTP 500 or HTTP 417', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/Patient/PAT-2026-00001', 'Internal Server Error')
    );

    await expect(gateway.findPatientByCode('PAT-2026-00001')).rejects.toThrow(ERPNextApiError);
  });

  it('findPatientsByCustomer throws loudly on HTTP 417 instead of returning empty array', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Patient', 'DataError: Field not permitted in query')
    );

    await expect(gateway.findPatientsByCustomer('mdi bridge')).rejects.toThrow(ERPNextApiError);
  });

  it('findPatientsByPhone throws loudly on network/API failures instead of returning empty array', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/Patient', 'ERPNext unreachable')
    );

    await expect(gateway.findPatientsByPhone('01012345678')).rejects.toThrow(ERPNextApiError);
  });

  it('retries list queries without unprovisioned optional pinned fields like custom_pinned_symptoms_json', async () => {
    const getSpy = vi
      .spyOn(erpnext, 'get')
      .mockRejectedValueOnce(
        new ERPNextApiError(
          417,
          '/api/resource/Patient',
          'Field not permitted in query: custom_pinned_symptoms_json'
        )
      )
      .mockResolvedValueOnce([
        {
          name: 'PAT-0001',
          patient_name: 'مريض تجريبي',
          status: 'Active',
          custom_subscription_tier: 'free',
        },
      ]);

    const res = await gateway.findPatientsByEmail('patient@example.com');
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe('PAT-0001');
    expect(getSpy).toHaveBeenCalledTimes(2);
    const secondCallUrl = getSpy.mock.calls[1][0] as string;
    expect(secondCallUrl).not.toContain('custom_pinned_symptoms_json');
  });
});
