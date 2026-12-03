import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EXTERNAL_SYNC_CONFIG } from '@/config/integrations';
import {
  PermanentSyncError,
  RateLimitSyncError,
  TransientSyncError,
  type PatientExternalSyncPayload,
  type ResolvedExternalTargetConfig,
} from '../../../domain/external-patient-sync.port';
import { MdiDietPatientSyncAdapter } from '../mdidiet-patient-sync.adapter';

const SAMPLE_TARGET: ResolvedExternalTargetConfig = {
  id: '11111111-1111-4111-8111-111111111111',
  tenantId: 'nutrishift-main',
  targetSystem: 'mdidiet',
  baseUrl: 'https://mdidiet.example.com',
  targetTenantId: 'tenant-mdidiet-1',
  secretEnvKey: 'TEST_MDIDIET_SYNC_SECRET',
  timeoutMs: 8000,
  isEnabled: true,
  configJson: null,
};

const SAMPLE_PAYLOAD: PatientExternalSyncPayload = {
  tenantId: 'nutrishift-main',
  patientId: 'PAT-00200',
  customerId: 'CUST-00080',
  familyRole: 'Child',
  primaryPatientId: 'PAT-00199',
  fullName: 'Omar Mahmoud Ali',
  email: 'family@example.com',
  mobile: '+201009998877',
  sex: 'Male',
  dob: '2016-08-14',
  country: 'Egypt',
  governorate: 'Giza',
  city: 'Dokki',
  addressLine1: '10 Tahrir St',
  eventType: 'patient.created',
};

describe('MdiDietPatientSyncAdapter', () => {
  const originalEnv = process.env.TEST_MDIDIET_SYNC_SECRET;

  beforeEach(() => {
    process.env.TEST_MDIDIET_SYNC_SECRET = '0123456789abcdef0123456789abcdef';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalEnv === undefined) {
      delete process.env.TEST_MDIDIET_SYNC_SECRET;
    } else {
      process.env.TEST_MDIDIET_SYNC_SECRET = originalEnv;
    }
  });

  it('signs body with HMAC-SHA256, normalizes fields, and returns externalId', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ externalId: 'mdi-cust-1', created: true }),
    });

    const adapter = new MdiDietPatientSyncAdapter(fetchSpy as unknown as typeof fetch);
    const result = await adapter.syncPatient(SAMPLE_TARGET, SAMPLE_PAYLOAD, 'idem-key-1');

    expect(result).toEqual({ externalId: 'mdi-cust-1', created: true });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://mdidiet.example.com/api/integrations/nutrishift/customers');

    const headers = init.headers as Record<string, string>;
    const timestamp = headers[EXTERNAL_SYNC_CONFIG.headers.timestamp];
    const signature = headers[EXTERNAL_SYNC_CONFIG.headers.signature];
    const rawBody = String(init.body);
    const parsedBody = JSON.parse(rawBody) as Record<string, unknown>;

    expect(headers[EXTERNAL_SYNC_CONFIG.headers.idempotencyKey]).toBe('idem-key-1');
    expect(parsedBody).toMatchObject({
      tenantId: 'tenant-mdidiet-1',
      provider: 'nutrishift_portal',
      patientId: 'PAT-00200',
      customerId: 'CUST-00080',
      familyRole: 'Child',
      primaryPatientId: 'PAT-00199',
      firstName: 'Omar',
      lastName: 'Mahmoud Ali',
      gender: 'male',
      state: 'Giza',
      phone: '+201009998877',
    });

    const expectedSig = crypto
      .createHmac('sha256', process.env.TEST_MDIDIET_SYNC_SECRET!)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');
    expect(signature).toBe(expectedSig);
  });

  it('uses configured neutral lastName placeholder for single-word names', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ externalId: 'mdi-cust-2', created: false }),
    });
    const adapter = new MdiDietPatientSyncAdapter(fetchSpy as unknown as typeof fetch);

    await adapter.syncPatient(
      SAMPLE_TARGET,
      { ...SAMPLE_PAYLOAD, fullName: 'Mahmoud' },
      'idem-single-name'
    );

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.firstName).toBe('Mahmoud');
    expect(body.lastName).toBe(EXTERNAL_SYNC_CONFIG.mdidiet.singleNameLastNamePlaceholder);
  });

  it('throws RateLimitSyncError with Retry-After delay on HTTP 429', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '120' }),
      text: async () => 'rate limited',
    });
    const adapter = new MdiDietPatientSyncAdapter(fetchSpy as unknown as typeof fetch);

    await expect(adapter.syncPatient(SAMPLE_TARGET, SAMPLE_PAYLOAD, 'idem-429')).rejects.toMatchObject({
      name: RateLimitSyncError.name,
      retryAfterMs: 120_000,
    });
  });

  it('throws TransientSyncError on HTTP 5xx and PermanentSyncError on HTTP 4xx', async () => {
    const fetch503 = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      headers: new Headers(),
      text: async () => 'service unavailable',
    });
    const adapter503 = new MdiDietPatientSyncAdapter(fetch503 as unknown as typeof fetch);
    await expect(
      adapter503.syncPatient(SAMPLE_TARGET, SAMPLE_PAYLOAD, 'idem-503')
    ).rejects.toBeInstanceOf(TransientSyncError);

    const fetch401 = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers(),
      text: async () => 'invalid signature',
    });
    const adapter401 = new MdiDietPatientSyncAdapter(fetch401 as unknown as typeof fetch);
    await expect(
      adapter401.syncPatient(SAMPLE_TARGET, SAMPLE_PAYLOAD, 'idem-401')
    ).rejects.toBeInstanceOf(PermanentSyncError);
  });
});
