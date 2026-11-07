import 'server-only';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import {
  RolePoliciesRegistry,
  RolePoliciesRegistrySchema,
  StaffOverridesRegistry,
  StaffOverridesRegistrySchema,
} from '../domain/permissions.types';
import {
  DEFAULT_ROLE_PERMISSIONS,
} from '@/config/permissions';
import { ROLE_LABELS } from '@/copy/settings';

const NOTE_DOC_SCHEMA = z.object({
  name: z.string(),
  title: z.string().optional(),
  content: z.string().optional().nullable(),
});

const ERPNEXT_POLICIES_NOTE = 'nutrishift_role_policies';
const ERPNEXT_OVERRIDES_NOTE = 'nutrishift_staff_overrides';

const REDIS_POLICIES_KEY = 'auth:role_policies';
const REDIS_OVERRIDES_KEY = 'auth:staff_overrides';
const REDIS_VERSION_KEY = 'auth:permissions:version';
const REDIS_TTL_SECONDS = 86400; // 24 hours

export function generateInitialRolePolicies(): RolePoliciesRegistry {
  const registry: RolePoliciesRegistry = {};
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

  for (const [roleId, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    const meta = ROLE_LABELS[roleId] || { title: roleId, description: '' };
    registry[roleId] = {
      roleId,
      title: meta.title,
      description: meta.description,
      isSystem: true,
      permissions: [...permissions],
      updatedAt: now,
      updatedBy: 'system',
    };
  }

  return registry;
}

export const INITIAL_ROLE_POLICIES = generateInitialRolePolicies();

/**
 * Loads all role policies from Redis -> ERPNext Note -> Default fallback with auto-bootstrap.
 */
export async function getRolePolicies(): Promise<RolePoliciesRegistry> {
  // 1. Redis Cache
  try {
    const cached = await redis.get(REDIS_POLICIES_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      return RolePoliciesRegistrySchema.parse(parsed);
    }
  } catch (err) {
    console.warn('[Role Policy Repo] Redis read notice:', err);
  }

  // 2. Fetch from ERPNext Note
  try {
    const notes = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_POLICIES_NOTE}"]]&fields=["name","title","content"]`,
      z.array(NOTE_DOC_SCHEMA),
      { revalidate: 60, tags: ['permissions'] }
    );

    if (notes && notes.length > 0 && notes[0].content) {
      try {
        const rawJson = JSON.parse(notes[0].content);
        const validated = RolePoliciesRegistrySchema.parse(rawJson);
        await redis.set(REDIS_POLICIES_KEY, JSON.stringify(validated), 'EX', REDIS_TTL_SECONDS);
        return validated;
      } catch (jsonErr) {
        console.error('[Role Policy Repo] Corrupted JSON in ERPNext Note:', jsonErr);
      }
    } else {
      // Auto-bootstrap
      await bootstrapRolePoliciesInERPNext();
    }
  } catch (err) {
    console.warn('[Role Policy Repo] ERPNext Note fetch error, using initial defaults:', err);
  }

  return INITIAL_ROLE_POLICIES;
}

/**
 * Auto-bootstraps role policies into ERPNext Note.
 */
async function bootstrapRolePoliciesInERPNext(): Promise<void> {
  const content = JSON.stringify(INITIAL_ROLE_POLICIES, null, 2);
  try {
    await erpnext.post('/api/resource/Note', z.unknown(), {
      title: ERPNEXT_POLICIES_NOTE,
      content,
      public: 0,
    });
    await redis.set(REDIS_POLICIES_KEY, JSON.stringify(INITIAL_ROLE_POLICIES), 'EX', REDIS_TTL_SECONDS);
  } catch (err) {
    console.warn('[Role Policy Repo] Failed to auto-bootstrap policies in ERPNext:', err);
  }
}

/**
 * Persists updated role policies into ERPNext and invalidates caches.
 */
export async function saveRolePolicies(
  registry: RolePoliciesRegistry
): Promise<RolePoliciesRegistry> {
  const validated = RolePoliciesRegistrySchema.parse(registry);
  const serialized = JSON.stringify(validated, null, 2);

  // 1. Upsert ERPNext Note
  try {
    const existing = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_POLICIES_NOTE}"]]&fields=["name","title"]`,
      z.array(NOTE_DOC_SCHEMA),
      { cache: 'no-store' }
    );

    if (existing && existing.length > 0) {
      await erpnext.put(`/api/resource/Note/${encodeURIComponent(existing[0].name)}`, z.unknown(), {
        content: serialized,
      });
    } else {
      await erpnext.post('/api/resource/Note', z.unknown(), {
        title: ERPNEXT_POLICIES_NOTE,
        content: serialized,
        public: 0,
      });
    }
  } catch (err) {
    console.error('[Role Policy Repo] Failed to persist role policies to ERPNext:', err);
    throw new Error('فشل في حفظ سياسات الصلاحيات في ERPNext');
  }

  // 2. Update Redis Cache & Bump version
  try {
    await redis.set(REDIS_POLICIES_KEY, JSON.stringify(validated), 'EX', REDIS_TTL_SECONDS);
    await redis.incr(REDIS_VERSION_KEY);
  } catch (err) {
    console.warn('[Role Policy Repo] Failed to update Redis cache:', err);
  }

  // 3. Invalidate Next.js cache
  revalidateTag('permissions', { expire: 0 });

  return validated;
}

/**
 * Loads staff role overrides registry.
 */
export async function getStaffOverrides(): Promise<StaffOverridesRegistry> {
  try {
    const cached = await redis.get(REDIS_OVERRIDES_KEY);
    if (cached) {
      return StaffOverridesRegistrySchema.parse(JSON.parse(cached));
    }
  } catch (err) {
    console.warn('[Role Policy Repo] Redis overrides read notice:', err);
  }

  try {
    const notes = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_OVERRIDES_NOTE}"]]&fields=["name","title","content"]`,
      z.array(NOTE_DOC_SCHEMA),
      { revalidate: 60, tags: ['permissions'] }
    );

    if (notes && notes.length > 0 && notes[0].content) {
      const parsed = StaffOverridesRegistrySchema.parse(JSON.parse(notes[0].content));
      await redis.set(REDIS_OVERRIDES_KEY, JSON.stringify(parsed), 'EX', REDIS_TTL_SECONDS);
      return parsed;
    }
  } catch (err) {
    console.warn('[Role Policy Repo] Fetch overrides error:', err);
  }

  return {};
}

/**
 * Saves staff role overrides registry.
 */
export async function saveStaffOverrides(
  registry: StaffOverridesRegistry
): Promise<StaffOverridesRegistry> {
  const validated = StaffOverridesRegistrySchema.parse(registry);
  const serialized = JSON.stringify(validated, null, 2);

  try {
    const existing = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      `/api/resource/Note?filters=[["title","=","${ERPNEXT_OVERRIDES_NOTE}"]]&fields=["name","title"]`,
      z.array(NOTE_DOC_SCHEMA),
      { cache: 'no-store' }
    );

    if (existing && existing.length > 0) {
      await erpnext.put(`/api/resource/Note/${encodeURIComponent(existing[0].name)}`, z.unknown(), {
        content: serialized,
      });
    } else {
      await erpnext.post('/api/resource/Note', z.unknown(), {
        title: ERPNEXT_OVERRIDES_NOTE,
        content: serialized,
        public: 0,
      });
    }
  } catch (err) {
    console.error('[Role Policy Repo] Failed to persist staff overrides to ERPNext:', err);
    throw new Error('فشل في حفظ استثناءات الطاقم في ERPNext');
  }

  try {
    await redis.set(REDIS_OVERRIDES_KEY, JSON.stringify(validated), 'EX', REDIS_TTL_SECONDS);
    await redis.incr(REDIS_VERSION_KEY);
  } catch (err) {
    console.warn('[Role Policy Repo] Failed to update Redis overrides cache:', err);
  }

  revalidateTag('permissions', { expire: 0 });
  return validated;
}
