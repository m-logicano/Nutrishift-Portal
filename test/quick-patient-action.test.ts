import { describe, it, expect, vi, beforeEach } from 'vitest';
import { syncMemberWithERPNext } from '@/lib/erpnext/services';
import { erpnext } from '@/lib/erpnext/client';

describe('syncMemberWithERPNext Patient Creation Logic', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('posts female sex, dob, and insurance attributes to ERPNext Patient', async () => {
    let capturedPatientPayload: any = null;

    vi.spyOn(erpnext, 'get').mockResolvedValue({ data: [] } as any);
    vi.spyOn(erpnext, 'post').mockImplementation(async (path: string, _schema: any, body: any) => {
      if (path.includes('Customer')) {
        return { name: 'CUST-001', customer_name: body.customer_name } as any;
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
        } as any;
      }
      return {} as any;
    });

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
    expect(capturedPatientPayload.sex).toBe('Female');
    expect(capturedPatientPayload.dob).toBe('1996-08-20');
    expect(capturedPatientPayload.custom_insurance_company).toBe('Misr Insurance');
    expect(capturedPatientPayload.custom_insurance_policy_no).toBe('MISR-12345');
  });

  it('defaults sex to Female if not specified', async () => {
    let capturedPatientPayload: any = null;

    vi.spyOn(erpnext, 'get').mockResolvedValue({ data: [] } as any);
    vi.spyOn(erpnext, 'post').mockImplementation(async (path: string, _schema: any, body: any) => {
      if (path.includes('Customer')) {
        return { name: 'CUST-002', customer_name: body.customer_name } as any;
      }
      if (path === '/api/resource/Patient' || path.endsWith('/Patient')) {
        capturedPatientPayload = body;
        return {
          name: 'PAT-00101',
          patient_name: body.patient_name,
          sex: body.sex,
        } as any;
      }
      return {} as any;
    });

    await syncMemberWithERPNext({
      email: 'sara@example.com',
      name: 'سارة خالد',
      phone: '01234567890',
    });

    expect(capturedPatientPayload.sex).toBe('Female');
  });
});
