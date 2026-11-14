import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { ERPNextPatientGateway } from '../../infrastructure/erpnext-patient.gateway';

describe('ERPNextPatientGateway fail-loud behavior', () => {
  let gateway: ERPNextPatientGateway;

  beforeEach(() => {
    vi.restoreAllMocks();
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
});
