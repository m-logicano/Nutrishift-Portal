import 'server-only';
import { cache } from 'react';
import { RBAC_STORAGE_CONFIG } from '@/config/permissions';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { ERPNextCustomerGateway } from '@/modules/patients/infrastructure/erpnext-customer.gateway';

function normalizeIdentifiers(identifiers: readonly string[]): string[] {
  return Array.from(
    new Set(identifiers.map((id) => id.trim().toLowerCase()).filter(Boolean))
  );
}

const getCachedPatientStatus = cache(async (patientId: string): Promise<string | null> => {
  const patient = await erpnextPatientGateway.findPatientByCode(patientId, { skipCache: true });
  return patient?.status ?? null;
});

const getCachedCustomerDisabled = cache(async (customerId: string): Promise<boolean> => {
  const customerGateway = new ERPNextCustomerGateway();
  const customer = await customerGateway.getCustomerById(customerId, { skipCache: true });
  return customer?.disabled === 1 || customer?.disabled === true;
});

async function checkERPNextPortalRevocationFallback(
  patientId?: string,
  customerId?: string
): Promise<boolean> {
  if (patientId?.trim()) {
    const status = await getCachedPatientStatus(patientId.trim());
    if (status && status.toLowerCase() === 'disabled') {
      return true;
    }
    if (status && status.toLowerCase() === 'active') {
      return false;
    }
    // Fail closed if the patient record referenced by an active session no longer exists
    return true;
  }

  if (customerId?.trim()) {
    return await getCachedCustomerDisabled(customerId.trim());
  }

  return false;
}

/**
 * Marks or clears portal session revocation in Redis so disabled patients/customers
 * are rejected on active JWT sessions without waiting for token expiry.
 */
export async function setPortalAccountRevocationState(
  identifiers: readonly string[],
  revoked: boolean
): Promise<void> {
  const normalized = normalizeIdentifiers(identifiers);
  if (normalized.length === 0) return;

  if (!isRedisAvailable()) {
    console.warn('[PortalRevocationRepo] Redis unavailable while updating revocation state:', {
      revoked,
      count: normalized.length,
    });
    return;
  }

  try {
    if (revoked) {
      await redis.sadd(RBAC_STORAGE_CONFIG.redisRevokedPortalUsersKey, ...normalized);
    } else {
      await redis.srem(RBAC_STORAGE_CONFIG.redisRevokedPortalUsersKey, ...normalized);
    }
  } catch (err) {
    tripRedisCircuitOnError(err);
    throw new Error(
      `[PortalRevocationRepo] Failed to update portal revocation state: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

/**
 * Checks whether a portal user's patient/customer session has been revoked.
 * Fast path reads Redis set `auth:portal:revoked`; if Redis is down, falls back to ERPNext.
 */
export async function isPortalAccountRevoked(
  identifiers: readonly string[],
  options?: { patientId?: string; customerId?: string }
): Promise<boolean> {
  const normalized = normalizeIdentifiers(identifiers);
  if (normalized.length === 0 && !options?.patientId && !options?.customerId) {
    return false;
  }

  if (isRedisAvailable()) {
    try {
      for (const identifier of normalized) {
        const member = await redis.sismember(
          RBAC_STORAGE_CONFIG.redisRevokedPortalUsersKey,
          identifier
        );
        if (member === 1) return true;
      }
      return false;
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[PortalRevocationRepo] Redis check failed, falling back to ERPNext:', {
        count: normalized.length,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return await checkERPNextPortalRevocationFallback(options?.patientId, options?.customerId);
}
