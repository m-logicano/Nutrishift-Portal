import { describe, it, expect, vi, beforeEach } from 'vitest';
import { syncMemberWithERPNext } from '@/lib/erpnext/services';
import { erpnext } from '@/lib/erpnext/client';

describe('syncMemberWithERPNext Patient Creation Logic', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('posts female sex, dob, and insurance attributes to ERPNext Patient', async () => {
    let capturedPatientPayload: Record<string, unknown> | null = null;

    vi.spyOn(erpnext, 'get').mockResolvedValue({ data: [] } as never);
    vi.spyOn(erpnext, 'post').mockImplementation(
      async (path: string, _schema: unknown, rawBody: unknown) => {
        const body = rawBody as Record<string, unknown>;
        if (path.includes('Customer')) {
          return { name: 'CUST-001', customer_name: body.customer_name } as never;
        }
        if (path === '/api/resource/Patient' || path.endsWith('/Patient')) {
          capturedPatientPayload = body;
          return {
            name: 'PAT-00100',
            patient_name: body.patient_name,
            sex: body.sex,
            dob: body.dob,
            custom_insurance_company: body.custom_insurance_company,
            custom_insurance_policy_no: body.custom_insurance_policy_no,
          } as never;
        }
        return {} as never;
      }
    );

    const result = await syncMemberWithERPNext({
      email: 'nour@example.com',
      name: 'نور الهدى',
      phone: '01099887766',
      sex: 'Female',
      dob: '1996-08-20',
      custom_insurance_company: 'Misr Insurance',
      custom_insurance_policy_no: 'MISR-12345',
    });

    expect(result.patient?.name).toBe('PAT-00100');
    expect(capturedPatientPayload).not.toBeNull();
    const payload = capturedPatientPayload as Record<string, unknown> | null;
    expect(payload?.sex).toBe('Female');
    expect(payload?.dob).toBe('1996-08-20');
    expect(payload?.custom_insurance_company).toBe('Misr Insurance');
    expect(payload?.custom_insurance_policy_no).toBe('MISR-12345');
  });

  it('defaults sex to Female if not specified', async () => {
    let capturedPatientPayload: Record<string, unknown> | null = null;

    vi.spyOn(erpnext, 'get').mockResolvedValue({ data: [] } as never);
    vi.spyOn(erpnext, 'post').mockImplementation(
      async (path: string, _schema: unknown, rawBody: unknown) => {
        const body = rawBody as Record<string, unknown>;
        if (path.includes('Customer')) {
          return { name: 'CUST-002', customer_name: body.customer_name } as never;
        }
        if (path === '/api/resource/Patient' || path.endsWith('/Patient')) {
          capturedPatientPayload = body;
          return {
            name: 'PAT-00101',
            patient_name: body.patient_name,
            sex: body.sex,
          } as never;
        }
        return {} as never;
      }
    );

    await syncMemberWithERPNext({
      email: 'sara@example.com',
      name: 'سارة خالد',
      phone: '01234567890',
    });

    const payload = capturedPatientPayload as Record<string, unknown> | null;
    expect(payload?.sex).toBe('Female');
  });
});
