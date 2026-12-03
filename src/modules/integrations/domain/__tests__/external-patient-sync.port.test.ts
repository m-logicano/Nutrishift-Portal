import { describe, it, expect } from 'vitest';
import {
  PatientExternalSyncPayloadSchema,
  PermanentSyncError,
  RateLimitSyncError,
  TransientSyncError,
} from '../external-patient-sync.port';

describe('external-patient-sync.port', () => {
  it('validates a complete patient sync payload', () => {
    const parsed = PatientExternalSyncPayloadSchema.parse({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00101',
      customerId: 'CUST-00050',
      familyRole: 'Primary Account Holder',
      fullName: 'Sara Hassan',
      email: 'sara@example.com',
      mobile: '+201001234567',
      sex: 'Female',
      dob: '1994-05-20',
      country: 'Egypt',
      governorate: 'Cairo',
      city: 'Maadi',
      eventType: 'patient.created',
    });

    expect(parsed.patientId).toBe('PAT-00101');
    expect(parsed.eventType).toBe('patient.created');
  });

  it('rejects malformed dob and empty fullName loudly', () => {
    expect(() =>
      PatientExternalSyncPayloadSchema.parse({
        tenantId: 'nutrishift-main',
        patientId: 'PAT-00101',
        customerId: 'CUST-00050',
        fullName: '   ',
        dob: '20-05-1994',
        eventType: 'patient.created',
      })
    ).toThrow();
  });

  it('preserves failure taxonomy metadata across error classes', () => {
    const transient = new TransientSyncError('Gateway timeout', 504);
    const rateLimited = new RateLimitSyncError('Too many requests', 45_000);
    const permanent = new PermanentSyncError('Bad signature', 401);

    expect(transient).toBeInstanceOf(Error);
    expect(transient.statusCode).toBe(504);
    expect(rateLimited.retryAfterMs).toBe(45_000);
    expect(permanent.statusCode).toBe(401);
  });
});
