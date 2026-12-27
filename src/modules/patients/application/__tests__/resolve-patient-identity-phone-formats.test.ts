import { describe, it, expect, vi } from 'vitest';
import { resolvePatientIdentity } from '../resolve-patient-identity';
import { ERPNextPatientGateway } from '../../infrastructure/erpnext-patient.gateway';
import type { PatientDoc } from '@/lib/erpnext/types';

describe('Resolve Patient Identity - Dual Phone Formats (US3)', () => {
  const mockPatient: PatientDoc = {
    name: 'PAT-00100',
    patient_name: 'سارة أحمد محمود',
    mobile: '+201012866559',
    customer: 'CUST-00100',
    status: 'Active',
    custom_subscription_tier: 'free',
    creation: '2026-11-14',
  };

  it('resolves patient when input phone is Egyptian local 01012866559', async () => {
    const mockGateway = {
      findPatientByCode: vi.fn(),
      findPatientsByPhone: vi.fn().mockImplementation((query) => {
        expect(Array.isArray(query)).toBe(true);
        expect(query).toContain('+201012866559');
        expect(query).toContain('01012866559');
        expect(query).toContain('201012866559');
        return Promise.resolve([mockPatient]);
      }),
    } as unknown as ERPNextPatientGateway;

    const result = await resolvePatientIdentity(
      { phone: '01012866559', fullName: 'سارة' },
      mockGateway
    );

    expect(result.status).toBe('CONFLICT_AMBIGUOUS');
    expect(result.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(result.resolvedPatient).toBeNull();
    expect(result.warnings?.some((w) => w.includes('PAT-00100'))).toBe(true);
  });

  it('resolves patient when input phone is dashed 010-1286-6559', async () => {
    const mockGateway = {
      findPatientByCode: vi.fn(),
      findPatientsByPhone: vi.fn().mockResolvedValue([mockPatient]),
    } as unknown as ERPNextPatientGateway;

    const result = await resolvePatientIdentity(
      { phone: '010-1286-6559', fullName: 'سارة' },
      mockGateway
    );

    expect(result.status).toBe('CONFLICT_AMBIGUOUS');
    expect(result.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(result.resolvedPatient).toBeNull();
    expect(result.warnings?.some((w) => w.includes('PAT-00100'))).toBe(true);
  });

  it('resolves patient when input phone has Arabic-Indic digits ٠١٠١٢٨٦٦٥٥٩', async () => {
    const mockGateway = {
      findPatientByCode: vi.fn(),
      findPatientsByPhone: vi.fn().mockImplementation((query) => {
        expect(query).toContain('+201012866559');
        return Promise.resolve([mockPatient]);
      }),
    } as unknown as ERPNextPatientGateway;

    const result = await resolvePatientIdentity(
      { phone: '٠١٠١٢٨٦٦٥٥٩', fullName: 'سارة' },
      mockGateway
    );

    expect(result.status).toBe('CONFLICT_AMBIGUOUS');
    expect(result.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(result.resolvedPatient).toBeNull();
    expect(result.warnings?.some((w) => w.includes('PAT-00100'))).toBe(true);
  });

  it('resolves Saudi patient when phone is Saudi local 0512345678', async () => {
    const saudiPatient: PatientDoc = {
      name: 'PAT-SA-002',
      patient_name: 'فيصل العتيبي',
      mobile: '+966512345678',
      customer: 'CUST-SA-002',
      status: 'Active',
      custom_subscription_tier: 'free',
      creation: '2026-11-14',
    };

    const mockGateway = {
      findPatientByCode: vi.fn(),
      findPatientsByPhone: vi.fn().mockImplementation((query) => {
        expect(query).toContain('+966512345678');
        expect(query).toContain('0512345678');
        expect(query).toContain('966512345678');
        return Promise.resolve([saudiPatient]);
      }),
    } as unknown as ERPNextPatientGateway;

    const result = await resolvePatientIdentity(
      { phone: '0512345678', fullName: 'فيصل' },
      mockGateway
    );

    expect(result.status).toBe('CONFLICT_AMBIGUOUS');
    expect(result.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(result.resolvedPatient).toBeNull();
    expect(result.warnings?.some((w) => w.includes('PAT-SA-002'))).toBe(true);
  });
});
