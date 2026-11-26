import 'server-only';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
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

/**
 * Retrieves the clinic defaults JSON configuration.
 * Resolution chain: Redis cache (<1ms) -> ERPNext Note DocType -> Default fallback with auto-bootstrap.
 */
export async function getClinicDefaults(): Promise<ClinicDefaults> {
  // 1. Check Redis cache
  try {
    const cached = await redis.get(REDIS_CONFIG_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      return ClinicDefaultsSchema.parse(parsed);
    }
  } catch (redisErr) {
    console.warn('[Clinic Defaults] Redis read notice:', redisErr);
  }

  // 2. Fetch from ERPNext
  try {
    const notes = await erpnext.get<Array<z.infer<typeof NoteDocSchema>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_NOTE_TITLE}"]]&fields=["name","title","content"]`,
      z.array(NoteDocSchema),
      { revalidate: 60, tags: ['clinic-defaults'] }
    );

    if (notes && notes.length > 0 && notes[0].content) {
      try {
        const rawJson = JSON.parse(notes[0].content);
        const validated = ClinicDefaultsSchema.parse(rawJson);

        // Store back into Redis
        await redis.set(REDIS_CONFIG_KEY, JSON.stringify(validated), 'EX', REDIS_TTL_SECONDS);
        return validated;
      } catch (jsonErr) {
        console.error('[Clinic Defaults] Corrupted JSON in ERPNext Note:', jsonErr);
      }
    } else {
      // 3. Auto-bootstrap defaults in ERPNext so it exists permanently
      await bootstrapClinicDefaultsInERPNext();
    }
  } catch (erpErr) {
    console.warn('[Clinic Defaults] Error fetching from ERPNext, returning fallback:', erpErr);
  }

  return DEFAULT_CLINIC_DEFAULTS;
}

/**
 * Persists updated clinic defaults into ERPNext and purges caches.
 */
export async function updateClinicDefaults(
  updated: Partial<ClinicDefaults>,
  actor: { email: string; role: string }
): Promise<ClinicDefaults> {
  const current = await getClinicDefaults();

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

  // 2. Refresh Redis cache
  await redis.set(REDIS_CONFIG_KEY, JSON.stringify(merged), 'EX', REDIS_TTL_SECONDS);
  try {
    revalidateTag('catalog', { expire: 0 });
    revalidateTag('clinic-defaults', { expire: 0 });
    await redis.del('clinic:catalog-config');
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
    await redis.set(REDIS_CONFIG_KEY, JSON.stringify(DEFAULT_CLINIC_DEFAULTS), 'EX', REDIS_TTL_SECONDS);
  } catch (err) {
    console.warn('[Clinic Defaults Bootstrap] Notice creating initial defaults in ERPNext:', err);
  }
}
