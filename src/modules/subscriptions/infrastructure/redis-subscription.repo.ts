import 'server-only';
import { redis } from '@/lib/redis/client';
import {
  ManualPaymentRequest,
  ManualPaymentRequestSchema,
  SubscriptionTelemetry,
  SubscriptionTelemetrySchema,
} from '../domain/subscription.types';

const REQUEST_KEY_PREFIX = 'subscription:manual-payment';
const PENDING_REQUESTS_ZSET = 'subscription:manual-payments:pending';
const PATIENT_PENDING_KEY_PREFIX = 'subscription:patient-pending';
const TELEMETRY_CACHE_PREFIX = 'subscription:telemetry';
const REQUEST_TTL_SECONDS = 90 * 86400; // 90 days
const TELEMETRY_CACHE_TTL_SECONDS = 300; // 5 minutes

/**
 * Persists a manual payment subscription request in Redis.
 */
export async function saveManualPaymentRequest(
  request: ManualPaymentRequest
): Promise<void> {
  const validated = ManualPaymentRequestSchema.parse(request);
  const key = `${REQUEST_KEY_PREFIX}:${validated.requestId}`;

  await redis.set(key, JSON.stringify(validated), 'EX', REQUEST_TTL_SECONDS);

  if (validated.status === 'pending_review') {
    const timestamp = new Date(validated.submittedAt).getTime() || Date.now();
    await redis.zadd(PENDING_REQUESTS_ZSET, timestamp, validated.requestId);
    await redis.set(
      `${PATIENT_PENDING_KEY_PREFIX}:${validated.patientId}`,
      validated.requestId,
      'EX',
      REQUEST_TTL_SECONDS
    );
  } else {
    await redis.zrem(PENDING_REQUESTS_ZSET, validated.requestId);
    await redis.del(`${PATIENT_PENDING_KEY_PREFIX}:${validated.patientId}`);
  }
}

/**
 * Retrieves a manual payment request by ID.
 */
export async function getManualPaymentRequest(
  requestId: string
): Promise<ManualPaymentRequest | null> {
  if (!requestId) return null;
  const raw = await redis.get(`${REQUEST_KEY_PREFIX}:${requestId}`);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return ManualPaymentRequestSchema.parse(parsed);
  } catch (err) {
    console.error(`[RedisSubscriptionRepo] Failed to parse request ${requestId}:`, err);
    return null;
  }
}

/**
 * Checks if a patient currently has a pending manual subscription request.
 */
export async function getPatientPendingRequestId(
  patientId: string
): Promise<string | null> {
  if (!patientId) return null;
  return await redis.get(`${PATIENT_PENDING_KEY_PREFIX}:${patientId}`);
}

/**
 * Retrieves all pending manual payment requests awaiting admin review.
 */
export async function getPendingManualPaymentRequests(): Promise<ManualPaymentRequest[]> {
  const requestIds = await redis.zrevrange(PENDING_REQUESTS_ZSET, 0, 99);
  if (!requestIds || requestIds.length === 0) return [];

  const requests: ManualPaymentRequest[] = [];
  for (const id of requestIds) {
    const item = await getManualPaymentRequest(id);
    if (item && item.status === 'pending_review') {
      requests.push(item);
    } else {
      await redis.zrem(PENDING_REQUESTS_ZSET, id);
    }
  }

  return requests;
}

/**
 * Updates status of a manual payment request upon admin approval or rejection.
 */
export async function updateManualPaymentRequestStatus(
  requestId: string,
  status: 'approved' | 'rejected',
  details: {
    reviewedBy: string;
    rejectionReason?: string;
    salesInvoiceId?: string;
    paymentEntryId?: string;
  }
): Promise<ManualPaymentRequest> {
  const existing = await getManualPaymentRequest(requestId);
  if (!existing) {
    throw new Error(`لم يتم العثور على طلب الاشتراك رقم: ${requestId}`);
  }

  const updated: ManualPaymentRequest = {
    ...existing,
    status,
    reviewedAt: new Date().toISOString(),
    reviewedBy: details.reviewedBy,
    rejectionReason: details.rejectionReason,
    salesInvoiceId: details.salesInvoiceId || existing.salesInvoiceId,
    paymentEntryId: details.paymentEntryId || existing.paymentEntryId,
  };

  await saveManualPaymentRequest(updated);
  return updated;
}

/**
 * Caches calculated subscription telemetry for a patient.
 */
export async function cachePatientSubscriptionTelemetry(
  patientId: string,
  telemetry: SubscriptionTelemetry
): Promise<void> {
  const key = `${TELEMETRY_CACHE_PREFIX}:${patientId}`;
  await redis.set(
    key,
    JSON.stringify(telemetry),
    'EX',
    TELEMETRY_CACHE_TTL_SECONDS
  );
}

/**
 * Retrieves cached subscription telemetry for a patient.
 */
export async function getCachedPatientSubscriptionTelemetry(
  patientId: string
): Promise<SubscriptionTelemetry | null> {
  const key = `${TELEMETRY_CACHE_PREFIX}:${patientId}`;
  const raw = await redis.get(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return SubscriptionTelemetrySchema.parse(parsed);
  } catch {
    return null;
  }
}
