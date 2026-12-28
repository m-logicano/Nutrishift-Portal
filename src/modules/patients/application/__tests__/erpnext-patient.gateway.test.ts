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

  it('updatePatientIdentity resets middle_name/last_name and sends explicit nulls for cleared fields', async () => {
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'PAT-001',
      patient_name: 'Mona Hassan',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    await gateway.updatePatientIdentity({
      patientId: 'PAT-001',
      patientName: '  Mona Hassan  ',
      mobile: '+201012345678',
      country: 'Egypt',
      dob: null,
      sex: 'Female',
      maritalStatus: null,
      occupation: 'Engineer',
      jobCompany: null,
      referralSource: null,
      status: 'Active',
    });

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-001',
      expect.anything(),
      expect.objectContaining({
        patient_name: 'Mona Hassan',
        first_name: 'Mona Hassan',
        middle_name: '',
        last_name: '',
        dob: null,
        marital_status: null,
        custom_job_company: null,
        custom_referral_source: null,
        status: 'Active',
      })
    );
  });

  it('updatePatientInsurance explicitly clears all 5 fields to null for Self-Pay', async () => {
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'PAT-001',
      patient_name: 'Mona Hassan',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    await gateway.updatePatientInsurance({
      patientId: 'PAT-001',
      insuranceCompany: null,
      insurancePlan: null,
      insurancePolicyNo: null,
      insuranceCode: null,
      insuranceExpiry: null,
    });

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-001',
      expect.anything(),
      {
        custom_insurance_company: null,
        custom_insurance_plan: null,
        custom_insurance_policy_no: null,
        custom_insurance_code: null,
        custom_insurance_expiry: null,
      }
    );
  });

  it('updateClinicalProfile forwards primary_healthcare_practitioner and blood_group', async () => {
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'PAT-001',
      patient_name: 'Mona Hassan',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    await gateway.updateClinicalProfile({
      patientId: 'PAT-001',
      primaryHealthcarePractitioner: 'Dr. Amr',
      bloodGroup: 'A+',
      allergies: 'Peanuts',
    });

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-001',
      expect.anything(),
      expect.objectContaining({
        primary_healthcare_practitioner: 'Dr. Amr',
        blood_group: 'A+',
        allergies: 'Peanuts',
      })
    );
  });

  it('createPatient preserves full patient_name in first_name, resets middle_name/last_name, and sets invite_user=0', async () => {
    const postSpy = vi.spyOn(erpnext, 'post').mockResolvedValueOnce({
      name: 'PAT-2026-00123',
      patient_name: 'سالم جميل حسن',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    await gateway.createPatient({
      first_name: 'سالم',
      patient_name: 'سالم جميل حسن',
      customer: 'CUST-123',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/resource/Patient',
      expect.anything(),
      expect.objectContaining({
        first_name: 'سالم جميل حسن',
        middle_name: '',
        last_name: '',
        patient_name: 'سالم جميل حسن',
        invite_user: 0,
      })
    );
  });

  it('updatePatientEmailAndCustomer always sends invite_user=0', async () => {
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'PAT-2026-00123',
      patient_name: 'سالم جميل حسن',
      email: 'salem@gmail.com',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    await gateway.updatePatientEmailAndCustomer('PAT-2026-00123', 'Salem@gmail.com', 'CUST-123');

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-2026-00123',
      expect.anything(),
      {
        email: 'salem@gmail.com',
        customer: 'CUST-123',
        invite_user: 0,
      }
    );
  });

  it('updatePatientDemographics preserves full patient_name in first_name and resets middle_name/last_name', async () => {
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'PAT-2026-00123',
      patient_name: 'سالم جميل حسن',
      status: 'Active',
      custom_subscription_tier: 'free',
    });

    await gateway.updatePatientDemographics({
      patientId: 'PAT-2026-00123',
      patientName: 'سالم جميل حسن',
      mobile: '+201012345678',
      country: 'Egypt',
    });

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-2026-00123',
      expect.anything(),
      expect.objectContaining({
        patient_name: 'سالم جميل حسن',
        first_name: 'سالم جميل حسن',
        middle_name: '',
        last_name: '',
      })
    );
  });

  it('findPatientContactsByIds deduplicates IDs, skips empty input, and normalizes contact fields', async () => {
    const getSpy = vi.spyOn(erpnext, 'get').mockResolvedValueOnce([
      {
        name: 'PAT-001',
        patient_name: '  أحمد علي  ',
        mobile: ' 01012345678 ',
        email: '   ',
      },
      {
        name: 'PAT-002',
        patient_name: 'سارة محمد',
        mobile: null,
        email: 'sara@example.com',
      },
    ]);

    const empty = await gateway.findPatientContactsByIds(['', '   ']);
    expect(empty.size).toBe(0);
    expect(getSpy).not.toHaveBeenCalled();

    const map = await gateway.findPatientContactsByIds([
      'PAT-001',
      ' PAT-001 ',
      'PAT-002',
    ]);

    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(map.get('PAT-001')).toEqual({
      patientId: 'PAT-001',
      patientName: 'أحمد علي',
      mobile: '01012345678',
      email: null,
    });
    expect(map.get('PAT-002')).toEqual({
      patientId: 'PAT-002',
      patientName: 'سارة محمد',
      mobile: null,
      email: 'sara@example.com',
    });
  });
});
