import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { PatientDoc, PatientDocSchema } from '@/lib/erpnext/types';
import type { UpdatePatientMedicalDataInput } from '../domain/patient.types';
import { z } from 'zod';

const PatientListSchema = z.array(PatientDocSchema);
const GATEWAY_PATIENT_FIELDS = JSON.stringify([
  'name',
  'patient_name',
  'customer',
  'mobile',
  'email',
  'status',
  'country',
  'blood_group',
  'sex',
  'dob',
  'custom_family_role',
  'custom_primary_patient',
  'custom_subscription_tier',
  'workflow_state',
  'custom_intake_hash',
  'medical_history',
  'allergies',
  'occupation',
  'creation',
]);

export class ERPNextPatientGateway {
  /**
   * Find patient by explicit code or name (e.g. PAT-00100)
   */
  async findPatientByCode(code: string): Promise<PatientDoc | null> {
    const cleanCode = (code || '').trim();
    if (!cleanCode) return null;

    try {
      return await erpnext.get<PatientDoc>(
        `/api/resource/Patient/${encodeURIComponent(cleanCode)}`,
        PatientDocSchema,
        { tags: [`patient-${cleanCode}`], revalidate: 60 }
      );
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      console.error('[ERPNextPatientGateway] Error finding patient by code:', err);
      throw err;
    }
  }

  /**
   * Find patient by intake idempotency hash
   */
  async findPatientByIntakeHash(hash: string): Promise<PatientDoc | null> {
    const cleanHash = (hash || '').trim();
    if (!cleanHash) return null;

    try {
      const res = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["custom_intake_hash","=","${encodeURIComponent(cleanHash)}"]]&fields=${GATEWAY_PATIENT_FIELDS}`,
        PatientListSchema,
        { tags: [`patient-hash-${cleanHash}`], revalidate: 0 }
      );
      return res && res.length > 0 ? res[0] : null;
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patient by intake hash:', err);
      throw err;
    }
  }

  /**
   * Search all patients linked to a specific Customer billing account
   */
  async findPatientsByCustomer(customerName: string): Promise<PatientDoc[]> {
    const cleanCustomer = (customerName || '').trim();
    if (!cleanCustomer) return [];

    try {
      const res = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["customer","=","${encodeURIComponent(cleanCustomer)}"]]&fields=${GATEWAY_PATIENT_FIELDS}`,
        PatientListSchema,
        { tags: [`patients-cust-${cleanCustomer}`], revalidate: 60 }
      );
      return res || [];
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patients by customer:', err);
      throw err;
    }
  }

  /**
   * Search patients by mobile number digits or array of formatted variations (dual query)
   */
  async findPatientsByPhone(phoneQuery: string | string[]): Promise<PatientDoc[]> {
    if (Array.isArray(phoneQuery)) {
      const validPhones = phoneQuery
        .map((p) => (p || '').trim())
        .filter((p) => p.length >= 8);
      if (validPhones.length === 0) return [];

      const quoted = validPhones.map((p) => `"${encodeURIComponent(p)}"`).join(',');
      try {
        const res = await erpnext.get<PatientDoc[]>(
          `/api/resource/Patient?filters=[["mobile","in",[${quoted}]]]&fields=${GATEWAY_PATIENT_FIELDS}`,
          PatientListSchema,
          { tags: [`patients-phone-dual-${validPhones[0]}`], revalidate: 60 }
        );
        return res || [];
      } catch (err) {
        console.error('[ERPNextPatientGateway] Error finding patients by dual phone:', err);
        throw err;
      }
    }

    const cleanDigits = phoneQuery.replace(/[^0-9]/g, '');
    if (!cleanDigits) return [];

    try {
      const res = await erpnext.get<PatientDoc[]>(
        `/api/resource/Patient?filters=[["mobile","like","%${encodeURIComponent(cleanDigits)}%"]]&fields=${GATEWAY_PATIENT_FIELDS}`,
        PatientListSchema,
        { tags: [`patients-phone-${cleanDigits}`], revalidate: 60 }
      );
      return res || [];
    } catch (err) {
      console.error('[ERPNextPatientGateway] Error finding patients by phone:', err);
      throw err;
    }
  }

  /**
   * Create an ERPNext Patient record
   */
  async createPatient(data: {
    first_name: string;
    patient_name: string;
    customer: string;
    sex?: 'Male' | 'Female' | 'Other';
    dob?: string;
    mobile?: string;
    email?: string;
    country?: string;
    workflow_state?: string;
    custom_intake_hash?: string;
    medical_history?: string;
    allergies?: string;
    occupation?: string;
    custom_family_role?: string;
    custom_primary_patient?: string;
  }): Promise<PatientDoc> {
    return erpnext.post<PatientDoc>(
      '/api/resource/Patient',
      PatientDocSchema,
      {
        first_name: data.first_name,
        patient_name: data.patient_name,
        customer: data.customer,
        sex: data.sex || 'Female',
        dob: data.dob || undefined,
        status: 'Active',
        country: data.country || 'Egypt',
        workflow_state: data.workflow_state || 'New',
        custom_intake_hash: data.custom_intake_hash || undefined,
        medical_history: data.medical_history || undefined,
        allergies: data.allergies || undefined,
        occupation: data.occupation || undefined,
        mobile: data.mobile || undefined,
        email: data.email || undefined,
        custom_family_role: data.custom_family_role || 'Primary Account Holder',
        custom_primary_patient: data.custom_primary_patient || undefined,
      }
    );
  }

  /**
   * Update existing patient medical data and history upon re-assessment
   */
  async updatePatientMedicalData(input: UpdatePatientMedicalDataInput): Promise<PatientDoc> {
    const { patientId, medicalHistory, allergies, occupation } = input;
    const cleanId = (patientId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextPatientGateway] patientId is required to update medical data');
    }

    const payload: Record<string, unknown> = {};
    if (medicalHistory !== undefined) payload.medical_history = medicalHistory;
    if (allergies !== undefined) payload.allergies = allergies;
    if (occupation !== undefined) payload.occupation = occupation;

    return erpnext.put<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(cleanId)}`,
      PatientDocSchema,
      payload
    );
  }
}
