import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { isRedisAvailable } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import { logAudit } from '@/lib/audit/logger';

// Re-export all domain types, schemas, and pure helper functions
export * from './clinic-settings.types';
import {
  ClinicDefaultsSchema,
  DEFAULT_CLINIC_DEFAULTS,
  type ClinicDefaults,
} from './clinic-settings.types';

const REDIS_CONFIG_KEY = 'clinic:defaults';
const REDIS_TTL_SECONDS = 3600; // 1 hour cache
const ERPNEXT_NOTE_TITLE = 'nutrishift_clinic_defaults';

// ERPNext Note DocType schema
const NoteDocSchema = z.object({
  name: z.string(),
  title: z.string().optional(),
  content: z.string().optional().nullable(),
});

async function readClinicDefaultsFromCache(): Promise<ClinicDefaults | null> {
  if (!isRedisAvailable()) {
    return null;
  }
  try {
    const cached = await redis.get(REDIS_CONFIG_KEY);
    return cached ? ClinicDefaultsSchema.parse(JSON.parse(cached)) : null;
  } catch (redisErr) {
    console.warn('[Clinic Defaults] Redis read notice:', redisErr);
    return null;
  }
}

async function writeClinicDefaultsToCache(defaults: ClinicDefaults): Promise<void> {
  if (!isRedisAvailable()) {
    return;
  }
  try {
    await redis.set(REDIS_CONFIG_KEY, JSON.stringify(defaults), 'EX', REDIS_TTL_SECONDS);
  } catch (redisErr) {
    console.warn('[Clinic Defaults] Redis write notice:', redisErr);
  }
}

function parseClinicDefaultsNote(content: string): ClinicDefaults | null {
  try {
    return ClinicDefaultsSchema.parse(JSON.parse(content));
  } catch (jsonErr) {
    console.error('[Clinic Defaults] Corrupted JSON in ERPNext Note:', jsonErr);
    return null;
  }
}

async function fetchClinicDefaultsUncached(): Promise<ClinicDefaults> {
  const cached = await readClinicDefaultsFromCache();
  if (cached) {
    return cached;
  }

  try {
    const notes = await erpnext.get<Array<z.infer<typeof NoteDocSchema>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_NOTE_TITLE}"]]&fields=["name","title","content"]`,
      z.array(NoteDocSchema),
      { revalidate: 60, tags: ['clinic-defaults'] }
    );

    const noteContent = notes?.[0]?.content;
    if (noteContent) {
      const validated = parseClinicDefaultsNote(noteContent);
      if (validated) {
        await writeClinicDefaultsToCache(validated);
        return validated;
      }
    } else if (!notes || notes.length === 0) {
      await bootstrapClinicDefaultsInERPNext();
    }
  } catch (erpErr) {
    console.warn('[Clinic Defaults] Error fetching from ERPNext, returning fallback:', erpErr);
  }

  return DEFAULT_CLINIC_DEFAULTS;
}

const getCachedClinicDefaultsForRequest = cache(fetchClinicDefaultsUncached);

/**
 * Retrieves the clinic defaults JSON configuration.
 * Deduplicated per RSC request via React cache().
 * Resolution chain: Redis cache (<1ms) -> ERPNext Note DocType -> Default fallback with auto-bootstrap.
 */
export async function getClinicDefaults(): Promise<ClinicDefaults> {
  return getCachedClinicDefaultsForRequest();
}

/**
 * Persists updated clinic defaults into ERPNext and purges caches.
 */
export async function updateClinicDefaults(
  updated: Partial<ClinicDefaults>,
  actor: { email: string; role: string }
): Promise<ClinicDefaults> {
  const current = await fetchClinicDefaultsUncached();

  const merged = ClinicDefaultsSchema.parse({
    ...current,
    ...updated,
  });

  const serialized = JSON.stringify(merged, null, 2);

  // 1. Upsert into ERPNext Note
  try {
    const existing = await erpnext.get<Array<{ name: string; title?: string }>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_NOTE_TITLE}"]]&fields=["name","title"]`,
      z.array(z.object({ name: z.string(), title: z.string().optional() }))
    );

    if (existing && existing.length > 0) {
      await erpnext.put(
        `/api/resource/Note/${encodeURIComponent(existing[0].name)}`,
        z.any(),
        { content: serialized }
      );
    } else {
      await erpnext.post(
        '/api/resource/Note',
        z.any(),
        {
          title: ERPNEXT_NOTE_TITLE,
          content: serialized,
          public: 0,
        }
      );
    }
  } catch (err) {
    console.error('[Clinic Defaults] Failed to persist to ERPNext:', err);
    throw new Error('Failed to update clinic defaults in ERPNext.');
  }

  // 2. Refresh Redis cache (best-effort, non-fatal if Redis is temporarily unavailable)
  await writeClinicDefaultsToCache(merged);
  try {
    revalidateTag('catalog', { expire: 0 });
    revalidateTag('clinic-defaults', { expire: 0 });
    if (isRedisAvailable()) {
      await redis.del('clinic:catalog-config');
    }
  } catch (cErr) {
    console.warn('[Clinic Defaults] Cache revalidation notice:', cErr);
  }

  // 3. Log audit event
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'clinic_defaults.update',
    targetType: 'ClinicDefaults',
    targetId: ERPNEXT_NOTE_TITLE,
    metadata: {
      updatedFields: Object.keys(updated),
    },
  });

  return merged;
}

/**
 * Creates the initial Note record in ERPNext with default settings.
 */
async function bootstrapClinicDefaultsInERPNext(): Promise<void> {
  try {
    const serialized = JSON.stringify(DEFAULT_CLINIC_DEFAULTS, null, 2);
    await erpnext.post(
      '/api/resource/Note',
      z.any(),
      {
        title: ERPNEXT_NOTE_TITLE,
        content: serialized,
        public: 0,
      }
    );
    await writeClinicDefaultsToCache(DEFAULT_CLINIC_DEFAULTS);
  } catch (err) {
    console.warn('[Clinic Defaults Bootstrap] Notice creating initial defaults in ERPNext:', err);
  }
}
