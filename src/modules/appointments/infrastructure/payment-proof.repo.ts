import 'server-only';
import { redis } from '@/lib/redis/client';
import {
  AppointmentPaymentProof,
  AppointmentPaymentProofSchema,
  AppointmentPaymentProofStatus,
} from '../domain/payment-proof.types';

const PROOF_KEY_PREFIX = 'appointment-payment-proof';
const PENDING_PROOFS_ZSET = 'appointment-payment-proofs:pending';
const PROOF_TTL_SECONDS = 30 * 86400; // 30 days
const IDEMPOTENCY_LOCK_PREFIX = 'lock:payment-proof';

/**
 * Saves or updates an appointment payment proof record in Redis.
 */
export async function saveAppointmentPaymentProof(proof: AppointmentPaymentProof): Promise<void> {
  const validated = AppointmentPaymentProofSchema.parse(proof);
  const key = `${PROOF_KEY_PREFIX}:${validated.appointmentId}`;

  await redis.set(key, JSON.stringify(validated), 'EX', PROOF_TTL_SECONDS);

  if (validated.status === 'pending_review') {
    const timestamp = new Date(validated.submittedAt).getTime() || Date.now();
    await redis.zadd(PENDING_PROOFS_ZSET, timestamp, validated.appointmentId);
  } else {
    await redis.zrem(PENDING_PROOFS_ZSET, validated.appointmentId);
  }
}

/**
 * Retrieves a payment proof by appointment ID.
 */
export async function getAppointmentPaymentProof(
  appointmentId: string
): Promise<AppointmentPaymentProof | null> {
  if (!appointmentId) return null;
  const key = `${PROOF_KEY_PREFIX}:${appointmentId}`;
  const raw = await redis.get(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    return AppointmentPaymentProofSchema.parse(parsed);
  } catch (err) {
    console.error(`[PaymentProofRepo] Failed to parse proof for ${appointmentId}:`, err);
    return null;
  }
}

/**
 * Updates status (verified / rejected) of an appointment payment proof.
 */
export async function updateAppointmentPaymentProofStatus(
  appointmentId: string,
  status: AppointmentPaymentProofStatus,
  reviewerInfo: {
    reviewedBy?: string;
    rejectionReason?: string;
    reconciledAmount?: number;
  }
): Promise<AppointmentPaymentProof> {
  const existing = await getAppointmentPaymentProof(appointmentId);
  if (!existing) {
    throw new Error(`لم يتم العثور على إثبات تحويل للموعد: ${appointmentId}`);
  }

  const nowIso = new Date().toISOString();
  const updated: AppointmentPaymentProof = {
    ...existing,
    status,
    reviewedAt: nowIso,
    reviewedBy: reviewerInfo.reviewedBy || existing.reviewedBy,
    rejectionReason: reviewerInfo.rejectionReason,
    amount: reviewerInfo.reconciledAmount ?? existing.amount,
  };

  await saveAppointmentPaymentProof(updated);
  return updated;
}

/**
 * Retrieves all pending appointment payment proofs awaiting reception review.
 */
export async function getPendingAppointmentPaymentProofs(): Promise<AppointmentPaymentProof[]> {
  const appointmentIds = await redis.zrevrange(PENDING_PROOFS_ZSET, 0, 99);
  if (!appointmentIds || appointmentIds.length === 0) return [];

  const proofs: AppointmentPaymentProof[] = [];
  for (const id of appointmentIds) {
    const proof = await getAppointmentPaymentProof(id);
    if (proof && proof.status === 'pending_review') {
      proofs.push(proof);
    } else {
      // Cleanup stale IDs
      await redis.zrem(PENDING_PROOFS_ZSET, id);
    }
  }

  return proofs;
}

/**
 * Removes any stored payment proof record and pending review index entry for an appointment.
 */
export async function deleteAppointmentPaymentProof(appointmentId: string): Promise<void> {
  if (!appointmentId) return;
  const key = `${PROOF_KEY_PREFIX}:${appointmentId}`;
  await Promise.all([
    redis.del(key),
    redis.zrem(PENDING_PROOFS_ZSET, appointmentId),
  ]);
}

/**
 * Acquires a short-lived submission lock to prevent duplicate rapid clicks by a patient.
 */
export async function acquirePaymentProofSubmissionLock(
  appointmentId: string,
  ttlSeconds = 30
): Promise<boolean> {
  const lockKey = `${IDEMPOTENCY_LOCK_PREFIX}:${appointmentId}`;
  const result = await redis.set(lockKey, '1', 'EX', ttlSeconds, 'NX');
  return Boolean(result);
}
