import 'server-only';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';

export interface AuditEntry {
  actor: string; // Staff email, userId or "system"
  actorRole: string; // 'receptionist' | 'dietitian' | 'admin' | 'system'
  action: string; // 'appointment.create' | 'appointment.checkin' | 'document.upload' | 'clinic_defaults.update'
  targetType: string; // 'Patient' | 'Patient Appointment' | 'File' | 'ClinicDefaults'
  targetId: string; // ID of the modified entity
  metadata?: Record<string, unknown>;
  timestamp?: string;
}

const AUDIT_LOG_KEY = 'audit:log';
const MAX_GLOBAL_LOGS = 5000;
const MAX_PATIENT_LOGS = 200;

/**
 * Appends an audit event to Redis with automatic trimming and per-patient indexing.
 */
export async function logAudit(entry: AuditEntry): Promise<void> {
  if (!isRedisAvailable()) {
    return;
  }
  try {
    const record: AuditEntry = {
      ...entry,
      timestamp: entry.timestamp || new Date().toISOString(),
    };

    const serialized = JSON.stringify(record);

    // 1. Global audit log stream
    await redis.lpush(AUDIT_LOG_KEY, serialized);
    await redis.ltrim(AUDIT_LOG_KEY, 0, MAX_GLOBAL_LOGS - 1);

    // 2. Per-patient audit trail if applicable
    if (entry.targetType === 'Patient' || entry.targetId.startsWith('PAT-')) {
      const patientKey = `audit:patient:${entry.targetId}`;
      await redis.lpush(patientKey, serialized);
      await redis.ltrim(patientKey, 0, MAX_PATIENT_LOGS - 1);
      await redis.expire(patientKey, 60 * 60 * 24 * 90); // 90 days retention
    }
  } catch (err) {
    tripRedisCircuitOnError(err);
    // Audit logging should never crash the main operation, but log to stderr
    console.error('[Audit Logger Error]:', err);
  }
}

/**
 * Retrieves the most recent audit events.
 */
export async function getRecentAuditLogs(limit: number = 50): Promise<AuditEntry[]> {
  if (!isRedisAvailable()) {
    return [];
  }
  try {
    const raw = await redis.lrange(AUDIT_LOG_KEY, 0, Math.min(limit, 200) - 1);
    return raw.map((item) => JSON.parse(item) as AuditEntry);
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.error('[Audit Logger Fetch Error]:', err);
    return [];
  }
}

/**
 * Retrieves audit history for a specific patient.
 */
export async function getPatientAuditLogs(patientId: string, limit: number = 20): Promise<AuditEntry[]> {
  if (!isRedisAvailable()) {
    return [];
  }
  try {
    const key = `audit:patient:${patientId}`;
    const raw = await redis.lrange(key, 0, Math.min(limit, 50) - 1);
    return raw.map((item) => JSON.parse(item) as AuditEntry);
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.error('[Patient Audit Fetch Error]:', err);
    return [];
  }
}
