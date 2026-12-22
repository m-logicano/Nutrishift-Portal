import 'server-only';
import { z } from 'zod';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { ConfigurationError, ServiceConfigurationError } from '@/lib/errors';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';

const AppointmentTypeDocSchema = z.object({
  name: z.string(),
  appointment_type: z.string().optional(),
  default_duration: z.coerce.number().int().nonnegative().optional().default(0),
  allow_booking_for: z.string().optional().nullable(),
});

const CachedAppointmentTypeSchema = z.object({
  appointmentTypeName: z.string().min(1),
  defaultDuration: z.number().int().positive(),
});

type AppointmentTypeDoc = z.infer<typeof AppointmentTypeDocSchema>;

export interface EnsureAppointmentTypeResult {
  appointmentTypeName: string;
  defaultDuration: number;
  created: boolean;
}

/**
 * Formats the deterministic scoped ERPNext Appointment Type name for a given duration.
 */
export function buildDurationAppointmentTypeName(baseType: string, durationMinutes: number): string {
  const { durationNameSeparator, durationSuffix } = APPOINTMENTS_CONFIG.appointmentTypes;
  return `${baseType.trim()}${durationNameSeparator}${durationMinutes}${durationSuffix}`;
}

function assertValidDuration(durationMinutes: number, baseType: string): void {
  const maxMinutes = APPOINTMENTS_CONFIG.appointmentTypes.maxDurationMinutes;
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > maxMinutes) {
    throw new ServiceConfigurationError(
      baseType,
      `Duration must be an integer between 1 and ${maxMinutes} minutes (received ${durationMinutes})`
    );
  }
}

function buildCacheKey(baseType: string, durationMinutes: number): string {
  return `${APPOINTMENTS_CONFIG.appointmentTypes.cacheKeyPrefix}${baseType}:${durationMinutes}`;
}

async function readCachedType(cacheKey: string): Promise<EnsureAppointmentTypeResult | null> {
  if (!isRedisAvailable()) {
    return null;
  }
  try {
    const raw = await redis.get(cacheKey);
    if (!raw) {
      return null;
    }
    const parsed = CachedAppointmentTypeSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return null;
    }
    return {
      appointmentTypeName: parsed.data.appointmentTypeName,
      defaultDuration: parsed.data.defaultDuration,
      created: false,
    };
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[appointment-type.repo] Redis read skipped:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function writeCachedType(cacheKey: string, result: EnsureAppointmentTypeResult): Promise<void> {
  if (!isRedisAvailable()) {
    return;
  }
  try {
    await redis.set(
      cacheKey,
      JSON.stringify({
        appointmentTypeName: result.appointmentTypeName,
        defaultDuration: result.defaultDuration,
      }),
      'EX',
      APPOINTMENTS_CONFIG.appointmentTypes.cacheTtlSeconds
    );
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[appointment-type.repo] Redis write skipped:', err instanceof Error ? err.message : String(err));
  }
}

async function fetchAppointmentTypeOrNull(typeName: string): Promise<AppointmentTypeDoc | null> {
  try {
    return await erpnext.get(
      `/api/resource/Appointment Type/${encodeURIComponent(typeName)}`,
      AppointmentTypeDocSchema,
      { revalidate: 0 }
    );
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

function isDuplicateError(error: unknown): boolean {
  if (!(error instanceof ERPNextApiError)) {
    return false;
  }
  if (error.status === 409) {
    return true;
  }
  const text = `${error.message} ${JSON.stringify(error.responseBody ?? '')}`;
  return text.includes('Duplicate') || text.includes('already exists');
}

function verifyDurationMatch(typeName: string, actualDuration: number, expectedDuration: number): void {
  if (actualDuration === expectedDuration) {
    return;
  }
  throw new ConfigurationError(
    `Appointment Type '${typeName}'`,
    `Expected default_duration=${expectedDuration}m, found ${actualDuration}m. Run setup script or fix ERPNext master data.`
  );
}

async function resolveOrCreateScopedType(
  scopedName: string,
  durationMinutes: number,
  allowBookingFor: string
): Promise<EnsureAppointmentTypeResult> {
  const existing = await fetchAppointmentTypeOrNull(scopedName);
  if (existing) {
    verifyDurationMatch(scopedName, existing.default_duration, durationMinutes);
    return { appointmentTypeName: scopedName, defaultDuration: durationMinutes, created: false };
  }

  try {
    await erpnext.post(
      '/api/resource/Appointment Type',
      AppointmentTypeDocSchema,
      {
        doctype: 'Appointment Type',
        appointment_type: scopedName,
        allow_booking_for: allowBookingFor,
        default_duration: durationMinutes,
      }
    );
    return { appointmentTypeName: scopedName, defaultDuration: durationMinutes, created: true };
  } catch (err) {
    if (!isDuplicateError(err)) {
      throw err;
    }
    const raced = await fetchAppointmentTypeOrNull(scopedName);
    if (!raced) {
      throw err;
    }
    verifyDurationMatch(scopedName, raced.default_duration, durationMinutes);
    return { appointmentTypeName: scopedName, defaultDuration: durationMinutes, created: false };
  }
}

/**
 * Ensures an ERPNext Appointment Type exists whose default_duration matches durationMinutes,
 * reusing the base Appointment Type when its native duration already matches and caching results in Redis.
 */
export async function ensureDurationAppointmentType(
  baseAppointmentType: string,
  durationMinutes: number
): Promise<EnsureAppointmentTypeResult> {
  const baseType = baseAppointmentType.trim() || APPOINTMENTS_CONFIG.appointmentTypes.baseTypeFallback;
  assertValidDuration(durationMinutes, baseType);

  const cacheKey = buildCacheKey(baseType, durationMinutes);
  const cached = await readCachedType(cacheKey);
  if (cached) {
    return cached;
  }

  const baseDoc = await fetchAppointmentTypeOrNull(baseType);
  if (!baseDoc) {
    throw new ConfigurationError(
      `Appointment Type '${baseType}'`,
      'Base Appointment Type does not exist in ERPNext. Run node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute'
    );
  }

  let resolved: EnsureAppointmentTypeResult;
  if (baseDoc.default_duration === durationMinutes) {
    resolved = { appointmentTypeName: baseType, defaultDuration: durationMinutes, created: false };
  } else {
    const scopedName = buildDurationAppointmentTypeName(baseType, durationMinutes);
    resolved = await resolveOrCreateScopedType(
      scopedName,
      durationMinutes,
      baseDoc.allow_booking_for || 'Practitioner'
    );
  }

  await writeCachedType(cacheKey, resolved);
  return resolved;
}
