import crypto from 'node:crypto';
import {
  EXTERNAL_SYNC_CONFIG,
  resolveIntegrationSecret,
} from '@/config/integrations';
import {
  ExternalSyncResponseSchema,
  PermanentSyncError,
  RateLimitSyncError,
  TransientSyncError,
  type ExternalPatientSyncPort,
  type ExternalSyncResponse,
  type PatientExternalSyncPayload,
  type ResolvedExternalTargetConfig,
} from '../../domain/external-patient-sync.port';

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = (tokens[0] || EXTERNAL_SYNC_CONFIG.mdidiet.singleNameLastNamePlaceholder).slice(0, 100);
  const rest = tokens.slice(1).join(' ').trim();
  const lastName = (rest || EXTERNAL_SYNC_CONFIG.mdidiet.singleNameLastNamePlaceholder).slice(0, 100);
  return { firstName, lastName };
}

function normalizeGender(sex?: 'Male' | 'Female' | 'Other'): 'male' | 'female' | 'other' | undefined {
  if (!sex) return undefined;
  return sex.toLowerCase() as 'male' | 'female' | 'other';
}

function parseRetryAfterMs(headerValue: string | null): number {
  if (!headerValue) return EXTERNAL_SYNC_CONFIG.queue.defaultRateLimitDelayMs;
  const seconds = Number(headerValue.trim());
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, EXTERNAL_SYNC_CONFIG.queue.maxDelayMs);
  }
  const parsedDate = Date.parse(headerValue);
  if (Number.isFinite(parsedDate)) {
    const diff = parsedDate - Date.now();
    if (diff > 0) return Math.min(diff, EXTERNAL_SYNC_CONFIG.queue.maxDelayMs);
  }
  return EXTERNAL_SYNC_CONFIG.queue.defaultRateLimitDelayMs;
}

export class MdiDietPatientSyncAdapter implements ExternalPatientSyncPort {
  readonly targetSystem = 'mdidiet' as const;

  constructor(private readonly fetchFn: typeof fetch = fetch) {}

  async syncPatient(
    targetConfig: ResolvedExternalTargetConfig,
    payload: PatientExternalSyncPayload,
    idempotencyKey: string
  ): Promise<ExternalSyncResponse> {
    let secret: string;
    try {
      secret = resolveIntegrationSecret(targetConfig.secretEnvKey);
    } catch (err) {
      throw new PermanentSyncError(err instanceof Error ? err.message : 'Missing signing secret');
    }

    const { firstName, lastName } = splitFullName(payload.fullName);
    const wireDto = {
      tenantId: targetConfig.targetTenantId,
      provider: EXTERNAL_SYNC_CONFIG.providerId,
      eventType: payload.eventType,
      patientId: payload.patientId,
      customerId: payload.customerId,
      ...(payload.familyRole ? { familyRole: payload.familyRole } : {}),
      ...(payload.primaryPatientId ? { primaryPatientId: payload.primaryPatientId } : {}),
      firstName,
      lastName,
      ...(payload.email ? { email: payload.email } : {}),
      ...(payload.mobile ? { phone: payload.mobile } : {}),
      ...(payload.sex ? { gender: normalizeGender(payload.sex) } : {}),
      ...(payload.dob ? { birthDate: payload.dob } : {}),
      ...(payload.country ? { country: payload.country } : {}),
      ...(payload.governorate ? { state: payload.governorate } : {}),
      ...(payload.city ? { city: payload.city } : {}),
      ...(payload.addressLine1 ? { address: payload.addressLine1 } : {}),
    };

    const rawBody = JSON.stringify(wireDto);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');

    const url = `${targetConfig.baseUrl.replace(/\/+$/, '')}${EXTERNAL_SYNC_CONFIG.endpoints.mdidiet.upsertCustomer}`;

    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          [EXTERNAL_SYNC_CONFIG.headers.timestamp]: timestamp,
          [EXTERNAL_SYNC_CONFIG.headers.signature]: signature,
          [EXTERNAL_SYNC_CONFIG.headers.idempotencyKey]: idempotencyKey,
        },
        body: rawBody,
        cache: 'no-store',
        signal: AbortSignal.timeout(targetConfig.timeoutMs),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error calling MdiDiet';
      throw new TransientSyncError(`[MdiDietAdapter] Request failed: ${msg}`);
    }

    if (response.status === 429) {
      const retryAfterMs = parseRetryAfterMs(response.headers.get('Retry-After'));
      throw new RateLimitSyncError('[MdiDietAdapter] Rate limited (HTTP 429)', retryAfterMs);
    }

    if (response.status >= 500) {
      const bodyText = await response.text().catch(() => '');
      throw new TransientSyncError(
        `[MdiDietAdapter] Upstream error HTTP ${response.status}: ${bodyText.slice(0, 300)}`,
        response.status
      );
    }

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      throw new PermanentSyncError(
        `[MdiDietAdapter] Rejected HTTP ${response.status}: ${bodyText.slice(0, 300)}`,
        response.status
      );
    }

    const rawJson: unknown = await response.json();
    const parsed = ExternalSyncResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new PermanentSyncError(
        `[MdiDietAdapter] Invalid response schema: ${parsed.error.issues[0]?.message}`,
        response.status
      );
    }
    return parsed.data;
  }
}

export const mdidietPatientSyncAdapter = new MdiDietPatientSyncAdapter();
