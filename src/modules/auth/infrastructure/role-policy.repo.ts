import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import { erpnextUserAdminGateway } from './erpnext-user-admin.gateway';
import {
  RolePoliciesRegistry,
  RolePoliciesRegistrySchema,
  StaffOverridesRegistry,
  StaffOverridesRegistrySchema,
} from '../domain/permissions.types';
import { reconcileRolePolicies } from '../domain/policy-reconciliation';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_KEYS,
  RBAC_STORAGE_CONFIG,
} from '@/config/permissions';
import { ROLE_LABELS } from '@/copy/settings';

const NOTE_DOC_SCHEMA = z.object({
  name: z.string(),
  title: z.string().optional(),
  content: z.string().optional().nullable(),
});

function buildLatestNoteEndpoint(title: string, fields: readonly string[]): string {
  const params = new URLSearchParams({
    filters: JSON.stringify([['title', '=', title]]),
    fields: JSON.stringify(fields),
    order_by: RBAC_STORAGE_CONFIG.noteOrderBy,
    limit_page_length: String(RBAC_STORAGE_CONFIG.noteLimit),
  });
  return `/api/resource/Note?${params.toString()}`;
}

/**
 * Generates initial system role policies stamped with the current permission catalog.
 */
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
      knownPermissions: [...PERMISSION_KEYS],
      updatedAt: now,
      updatedBy: 'system',
    };
  }

  return registry;
}

export const INITIAL_ROLE_POLICIES = generateInitialRolePolicies();

async function cachePoliciesInRedis(registry: RolePoliciesRegistry): Promise<void> {
  if (!isRedisAvailable()) return;
  try {
    await redis.set(
      RBAC_STORAGE_CONFIG.redisPoliciesKey,
      JSON.stringify(registry),
      'EX',
      RBAC_STORAGE_CONFIG.redisTtlSeconds
    );
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[Role Policy Repo] Failed to update Redis policies cache:', err);
  }
}

async function persistReconciledPoliciesToERPNext(
  registry: RolePoliciesRegistry,
  existingNoteName?: string
): Promise<void> {
  const serialized = JSON.stringify(registry, null, 2);
  try {
    let targetName = existingNoteName;
    if (!targetName) {
      const existing = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
        buildLatestNoteEndpoint(RBAC_STORAGE_CONFIG.erpnextPoliciesNote, ['name', 'title']),
        z.array(NOTE_DOC_SCHEMA),
        { cache: 'no-store' }
      );
      targetName = existing[0]?.name;
    }

    if (targetName) {
      await erpnext.put(`/api/resource/Note/${encodeURIComponent(targetName)}`, z.unknown(), {
        content: serialized,
      });
      return;
    }

    await erpnext.post('/api/resource/Note', z.unknown(), {
      title: RBAC_STORAGE_CONFIG.erpnextPoliciesNote,
      content: serialized,
      public: 0,
    });
  } catch (err) {
    console.error('[Role Policy Repo] Failed to self-heal reconciled policies in ERPNext:', {
      existingNoteName,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function readPoliciesFromRedis(): Promise<RolePoliciesRegistry | null> {
  if (!isRedisAvailable()) return null;
  try {
    const cached = await redis.get(RBAC_STORAGE_CONFIG.redisPoliciesKey);
    if (!cached) return null;
    const parsed = RolePoliciesRegistrySchema.parse(JSON.parse(cached));
    const reconciled = reconcileRolePolicies(parsed);
    if (reconciled.changed) {
      await cachePoliciesInRedis(reconciled.registry);
      await persistReconciledPoliciesToERPNext(reconciled.registry);
    }
    return reconciled.registry;
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[Role Policy Repo] Redis read notice:', err);
    return null;
  }
}

/**
 * Loads all role policies from Redis -> ERPNext Note -> Default fallback with auto-bootstrap
 * and automatic catalog reconciliation.
 */
export async function getRolePolicies(): Promise<RolePoliciesRegistry> {
  const cached = await readPoliciesFromRedis();
  if (cached) return cached;

  try {
    const notes = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      buildLatestNoteEndpoint(RBAC_STORAGE_CONFIG.erpnextPoliciesNote, ['name', 'title', 'content']),
      z.array(NOTE_DOC_SCHEMA),
      { revalidate: 60, tags: ['permissions'] }
    );

    if (notes && notes.length > 0 && notes[0].content) {
      const parsed = RolePoliciesRegistrySchema.parse(JSON.parse(notes[0].content));
      const reconciled = reconcileRolePolicies(parsed);
      await cachePoliciesInRedis(reconciled.registry);
      if (reconciled.changed) {
        await persistReconciledPoliciesToERPNext(reconciled.registry, notes[0].name);
      }
      return reconciled.registry;
    }

    await bootstrapRolePoliciesInERPNext();
  } catch (err) {
    console.warn('[Role Policy Repo] ERPNext Note fetch error, using initial defaults:', err);
  }

  return INITIAL_ROLE_POLICIES;
}

/**
 * Auto-bootstraps role policies into ERPNext Note guarded by an atomic Redis NX lock.
 */
async function bootstrapRolePoliciesInERPNext(): Promise<void> {
  if (!isRedisAvailable()) return;
  const content = JSON.stringify(INITIAL_ROLE_POLICIES, null, 2);
  try {
    const lockAcquired = await redis.set(
      RBAC_STORAGE_CONFIG.redisBootstrapLockKey,
      '1',
      'EX',
      RBAC_STORAGE_CONFIG.bootstrapLockTtlSeconds,
      'NX'
    );
    if (!lockAcquired) return;

    await erpnext.post('/api/resource/Note', z.unknown(), {
      title: RBAC_STORAGE_CONFIG.erpnextPoliciesNote,
      content,
      public: 0,
    });
    await cachePoliciesInRedis(INITIAL_ROLE_POLICIES);
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[Role Policy Repo] Failed to auto-bootstrap policies in ERPNext:', err);
  }
}

/**
 * Persists updated role policies into the latest ERPNext Note and invalidates caches.
 */
export async function saveRolePolicies(
  registry: RolePoliciesRegistry
): Promise<RolePoliciesRegistry> {
  const validated = RolePoliciesRegistrySchema.parse(registry);
  const serialized = JSON.stringify(validated, null, 2);

  try {
    const existing = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      buildLatestNoteEndpoint(RBAC_STORAGE_CONFIG.erpnextPoliciesNote, ['name', 'title']),
      z.array(NOTE_DOC_SCHEMA),
      { cache: 'no-store' }
    );

    if (existing && existing.length > 0) {
      await erpnext.put(`/api/resource/Note/${encodeURIComponent(existing[0].name)}`, z.unknown(), {
        content: serialized,
      });
    } else {
      await erpnext.post('/api/resource/Note', z.unknown(), {
        title: RBAC_STORAGE_CONFIG.erpnextPoliciesNote,
        content: serialized,
        public: 0,
      });
    }
  } catch (err) {
    console.error('[Role Policy Repo] Failed to persist role policies to ERPNext:', err);
    throw new Error('فشل في حفظ سياسات الصلاحيات في ERPNext');
  }

  if (isRedisAvailable()) {
    try {
      await redis.set(
        RBAC_STORAGE_CONFIG.redisPoliciesKey,
        JSON.stringify(validated),
        'EX',
        RBAC_STORAGE_CONFIG.redisTtlSeconds
      );
      await redis.incr(RBAC_STORAGE_CONFIG.redisVersionKey);
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Role Policy Repo] Failed to update Redis cache:', err);
    }
  }

  revalidateTag('permissions', { expire: 0 });
  return validated;
}

async function loadStaffOverridesFromERPNext(): Promise<StaffOverridesRegistry> {
  const notes = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
    buildLatestNoteEndpoint(RBAC_STORAGE_CONFIG.erpnextOverridesNote, ['name', 'title', 'content']),
    z.array(NOTE_DOC_SCHEMA),
    { revalidate: 60, tags: ['permissions'] }
  );

  if (notes && notes.length > 0 && notes[0].content) {
    const parsed = StaffOverridesRegistrySchema.parse(JSON.parse(notes[0].content));
    if (isRedisAvailable()) {
      try {
        await redis.set(
          RBAC_STORAGE_CONFIG.redisOverridesKey,
          JSON.stringify(parsed),
          'EX',
          RBAC_STORAGE_CONFIG.redisTtlSeconds
        );
      } catch (redisErr) {
        tripRedisCircuitOnError(redisErr);
        console.warn('[Role Policy Repo] Redis overrides cache write notice:', redisErr);
      }
    }
    return parsed;
  }

  return {};
}

/**
 * Loads staff role overrides registry for read/authorization resolution.
 */
export async function getStaffOverrides(): Promise<StaffOverridesRegistry> {
  if (isRedisAvailable()) {
    try {
      const cached = await redis.get(RBAC_STORAGE_CONFIG.redisOverridesKey);
      if (cached) {
        return StaffOverridesRegistrySchema.parse(JSON.parse(cached));
      }
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Role Policy Repo] Redis overrides read notice:', err);
    }
  }

  return await loadStaffOverridesFromERPNext();
}

/**
 * Strict override reader for write/mutation paths (Fail Loud).
 * Prevents read-modify-write mutations from overwriting the ERPNext Note with `{}` on transient errors.
 */
export async function getStaffOverridesStrict(): Promise<StaffOverridesRegistry> {
  if (isRedisAvailable()) {
    try {
      const cached = await redis.get(RBAC_STORAGE_CONFIG.redisOverridesKey);
      if (cached) {
        return StaffOverridesRegistrySchema.parse(JSON.parse(cached));
      }
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Role Policy Repo] Redis strict overrides read notice:', err);
    }
  }

  return await loadStaffOverridesFromERPNext();
}

const getCachedERPNextUserForRevocation = cache(
  async (identifier: string) => erpnextUserAdminGateway.getUserWithRoles(identifier)
);

async function checkERPNextRevocationFallback(identifiers: readonly string[]): Promise<boolean> {
  const ordered = [
    ...identifiers.filter((id) => id.includes('@')),
    ...identifiers.filter((id) => !id.includes('@')),
  ];

  for (const identifier of ordered) {
    const erpUser = await getCachedERPNextUserForRevocation(identifier);
    if (erpUser) {
      return !erpUser.enabled;
    }
  }

  // Fail closed when no matching Frappe User exists in ERPNext
  return true;
}

/**
 * Marks or clears staff session revocation immediately in Redis so disabled accounts
 * are rejected on active JWT sessions without waiting for token expiry.
 */
export async function setStaffRevocationState(
  identifiers: readonly string[],
  revoked: boolean
): Promise<void> {
  const normalized = Array.from(
    new Set(identifiers.map((id) => id.trim().toLowerCase()).filter(Boolean))
  );
  if (normalized.length === 0) return;

  if (revoked) {
    await redis.sadd(RBAC_STORAGE_CONFIG.redisRevokedUsersKey, ...normalized);
  } else {
    await redis.srem(RBAC_STORAGE_CONFIG.redisRevokedUsersKey, ...normalized);
  }
}

/**
 * Checks whether any identifier associated with a staff user is currently revoked.
 * Uses Redis as the fast path and falls back to ERPNext `User.enabled` (fail-closed if unavailable).
 */
export async function isStaffUserRevoked(identifiers: readonly string[]): Promise<boolean> {
  const normalized = Array.from(
    new Set(identifiers.map((id) => id.trim().toLowerCase()).filter(Boolean))
  );
  if (normalized.length === 0) return false;

  if (isRedisAvailable()) {
    try {
      for (const identifier of normalized) {
        const member = await redis.sismember(RBAC_STORAGE_CONFIG.redisRevokedUsersKey, identifier);
        if (member === 1) return true;
      }
      return false;
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Role Policy Repo] Redis revocation check failed, falling back to ERPNext:', {
        identifiers: normalized,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return await checkERPNextRevocationFallback(normalized);
}

/**
 * Saves staff role overrides registry into the latest ERPNext Note.
 */
export async function saveStaffOverrides(
  registry: StaffOverridesRegistry
): Promise<StaffOverridesRegistry> {
  const validated = StaffOverridesRegistrySchema.parse(registry);
  const serialized = JSON.stringify(validated, null, 2);

  try {
    const existing = await erpnext.get<Array<z.infer<typeof NOTE_DOC_SCHEMA>>>(
      buildLatestNoteEndpoint(RBAC_STORAGE_CONFIG.erpnextOverridesNote, ['name', 'title']),
      z.array(NOTE_DOC_SCHEMA),
      { cache: 'no-store' }
    );

    if (existing && existing.length > 0) {
      await erpnext.put(`/api/resource/Note/${encodeURIComponent(existing[0].name)}`, z.unknown(), {
        content: serialized,
      });
    } else {
      await erpnext.post('/api/resource/Note', z.unknown(), {
        title: RBAC_STORAGE_CONFIG.erpnextOverridesNote,
        content: serialized,
        public: 0,
      });
    }
  } catch (err) {
    console.error('[Role Policy Repo] Failed to persist staff overrides to ERPNext:', err);
    throw new Error('فشل في حفظ استثناءات الطاقم في ERPNext');
  }

  if (isRedisAvailable()) {
    try {
      await redis.set(
        RBAC_STORAGE_CONFIG.redisOverridesKey,
        JSON.stringify(validated),
        'EX',
        RBAC_STORAGE_CONFIG.redisTtlSeconds
      );
      await redis.incr(RBAC_STORAGE_CONFIG.redisVersionKey);
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Role Policy Repo] Failed to update Redis overrides cache:', err);
    }
  }

  revalidateTag('permissions', { expire: 0 });
  return validated;
}
