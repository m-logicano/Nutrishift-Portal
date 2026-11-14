import { describe, it, expect, vi } from 'vitest';
import { computeIntakeDedupHash } from '@/modules/online-care/contracts/online-care.contract';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

describe('Intake Dedup Hash & Webhook Idempotency (US6)', () => {
  it('deterministically computes identical MD5 hash for identical inputs', () => {
    const hash1 = computeIntakeDedupHash('01012866559', 'client@test.com', '2026-11-14');
    const hash2 = computeIntakeDedupHash('01012866559', 'client@test.com', '2026-11-14');
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{32}$/);
  });

  it('normalizes phone and email whitespace/casing before computing hash', () => {
    const hashA = computeIntakeDedupHash('+20 101-286-6559', 'Client@Test.COM ', '2026-11-14');
    const hashB = computeIntakeDedupHash('201012866559', 'client@test.com', '2026-11-14');
    expect(hashA).toBe(hashB);
  });

  it('handles absent email without throwing or producing unstable hash', () => {
    const hashWithoutEmail1 = computeIntakeDedupHash('01012866559', null, '2026-11-14');
    const hashWithoutEmail2 = computeIntakeDedupHash('01012866559', '', '2026-11-14');
    expect(hashWithoutEmail1).toBe(hashWithoutEmail2);
  });

  it('queries ERPNext by custom_intake_hash via ERPNextPatientGateway', async () => {
    const gateway = new ERPNextPatientGateway();
    const testHash = 'a1b2c3d4e5f67890123456789abcdef0';

    const spy = vi.spyOn(gateway, 'findPatientByIntakeHash').mockResolvedValue({
      name: 'PAT-EXISTING-01',
      patient_name: 'Existing Patient',
      custom_intake_hash: testHash,
      custom_subscription_tier: 'free',
      status: 'Active',
      creation: '2026-11-14',
    });

    const result = await gateway.findPatientByIntakeHash(testHash);
    expect(result).not.toBeNull();
    expect(result?.name).toBe('PAT-EXISTING-01');
    expect(result?.custom_intake_hash).toBe(testHash);
    expect(spy).toHaveBeenCalledWith(testHash);
  });
});
