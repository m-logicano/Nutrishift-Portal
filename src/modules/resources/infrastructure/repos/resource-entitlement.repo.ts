import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  GrantResourceEntitlementInputSchema,
  ResourceEntitlementSchema,
  type GrantResourceEntitlementInput,
  type ResourceEntitlementDTO,
} from '../../domain/portal-library.types';
import type { RegisteredAssetDTO } from '../../domain/resource.types';
import { registeredAssetRepo } from './registered-asset.repo';

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function normalizeDateOnly(raw: unknown): string | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    return formatMariaDbDateTime(raw).slice(0, 10);
  }
  const str = String(raw).trim();
  return str ? str.slice(0, 10) : null;
}

function mapEntitlementRow(row: Record<string, unknown>): ResourceEntitlementDTO {
  return ResourceEntitlementSchema.parse({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    customerId: String(row.customer_id),
    patientId: row.patient_id ? String(row.patient_id) : null,
    resourceId: String(row.resource_id),
    sourceModule: String(row.source_module),
    allowDownload: Boolean(row.allow_download),
    grantedBy: String(row.granted_by),
    grantedAt: formatMariaDbDateTime(row.granted_at as string | Date),
    validUntil: normalizeDateOnly(row.valid_until),
    revokedAt: row.revoked_at ? formatMariaDbDateTime(row.revoked_at as string | Date) : null,
    revokedBy: row.revoked_by ? String(row.revoked_by) : null,
    metadata: parseJsonObject(row.metadata_json),
  });
}

function isEntitlementActive(ent: ResourceEntitlementDTO, clinicToday: string): boolean {
  if (ent.revokedAt) return false;
  if (ent.validUntil && ent.validUntil < clinicToday) return false;
  return true;
}

function buildCompositeKey(tenantId: string, customerId: string, resourceId: string): string {
  return `${tenantId}::${customerId}::${resourceId}`;
}

export interface ActiveCustomerAssetEntitlement {
  readonly entitlement: ResourceEntitlementDTO;
  readonly asset: Pick<
    RegisteredAssetDTO,
    | 'id'
    | 'slug'
    | 'resourceKind'
    | 'titleAr'
    | 'titleEn'
    | 'descriptionAr'
    | 'descriptionEn'
    | 'deliveryMode'
    | 'isActive'
  >;
}

/**
 * Customer-owned entitlement repository for registered_asset resources.
 * Follows fail-loud MariaDB/test-store invariants matching RegisteredAssetRepository.
 */
export class ResourceEntitlementRepository {
  private readonly inMemoryStore = new Map<string, ResourceEntitlementDTO>();

  async grant(
    tenantId: string,
    rawInput: GrantResourceEntitlementInput
  ): Promise<{ readonly entitlement: ResourceEntitlementDTO; readonly alreadyGranted: boolean }> {
    requireTenantId(tenantId, 'ResourceEntitlementRepository.grant');
    const input = GrantResourceEntitlementInputSchema.parse(rawInput);
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceEntitlementRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const key = buildCompositeKey(tenantId, input.customerId, input.resourceId);
      const existing = this.inMemoryStore.get(key);
      const entitlement = ResourceEntitlementSchema.parse({
        id: existing?.id ?? `rent_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
        tenantId,
        customerId: input.customerId,
        patientId: input.patientId ?? existing?.patientId ?? null,
        resourceId: input.resourceId,
        sourceModule: input.sourceModule,
        allowDownload: input.allowDownload,
        grantedBy: input.grantedBy,
        grantedAt: now,
        validUntil: input.validUntil ?? null,
        revokedAt: null,
        revokedBy: null,
        metadata: input.metadata,
      });
      this.inMemoryStore.set(key, entitlement);
      return { entitlement, alreadyGranted: Boolean(existing) };
    }

    const [existingRows] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM app_resource_entitlements
       WHERE tenant_id = ? AND customer_id = ? AND resource_id = ? LIMIT 1`,
      [tenantId, input.customerId, input.resourceId]
    );
    const alreadyGranted = Boolean(existingRows[0]);
    const id = existingRows[0]
      ? String(existingRows[0].id)
      : `rent_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    await pool.execute<ResultSetHeader>(
      `INSERT INTO app_resource_entitlements (
         id, tenant_id, customer_id, patient_id, resource_id, source_module,
         allow_download, granted_by, granted_at, valid_until, revoked_at, revoked_by, metadata_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)
       ON DUPLICATE KEY UPDATE
         patient_id = COALESCE(VALUES(patient_id), patient_id),
         source_module = VALUES(source_module),
         allow_download = VALUES(allow_download),
         granted_by = VALUES(granted_by),
         granted_at = VALUES(granted_at),
         valid_until = VALUES(valid_until),
         revoked_at = NULL,
         revoked_by = NULL,
         metadata_json = VALUES(metadata_json)`,
      [
        id,
        tenantId,
        input.customerId,
        input.patientId ?? null,
        input.resourceId,
        input.sourceModule,
        input.allowDownload ? 1 : 0,
        input.grantedBy,
        now,
        input.validUntil ?? null,
        JSON.stringify(input.metadata),
      ]
    );

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM app_resource_entitlements
       WHERE tenant_id = ? AND customer_id = ? AND resource_id = ? LIMIT 1`,
      [tenantId, input.customerId, input.resourceId]
    );
    if (!rows[0]) {
      throw new Error(
        `[ResourceEntitlementRepository] Failed to reload entitlement for customer="${input.customerId}", resource="${input.resourceId}".`
      );
    }
    return {
      entitlement: mapEntitlementRow(rows[0] as Record<string, unknown>),
      alreadyGranted,
    };
  }

  async revoke(
    tenantId: string,
    customerId: string,
    resourceId: string,
    revokedBy: string
  ): Promise<boolean> {
    requireTenantId(tenantId, 'ResourceEntitlementRepository.revoke');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceEntitlementRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const key = buildCompositeKey(tenantId, customerId, resourceId);
      const existing = this.inMemoryStore.get(key);
      if (!existing || existing.revokedAt) return false;
      this.inMemoryStore.set(key, { ...existing, revokedAt: now, revokedBy });
      return true;
    }

    const [res] = await pool.execute<ResultSetHeader>(
      `UPDATE app_resource_entitlements
       SET revoked_at = ?, revoked_by = ?
       WHERE tenant_id = ? AND customer_id = ? AND resource_id = ? AND revoked_at IS NULL`,
      [now, revokedBy, tenantId, customerId, resourceId]
    );
    return res.affectedRows > 0;
  }

  async findActiveForCustomer(
    tenantId: string,
    customerId: string,
    resourceId: string,
    clinicToday: string
  ): Promise<ResourceEntitlementDTO | null> {
    requireTenantId(tenantId, 'ResourceEntitlementRepository.findActiveForCustomer');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceEntitlementRepository');

    if (!pool) {
      const ent = this.inMemoryStore.get(buildCompositeKey(tenantId, customerId, resourceId));
      return ent && isEntitlementActive(ent, clinicToday) ? ent : null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM app_resource_entitlements
       WHERE tenant_id = ? AND customer_id = ? AND resource_id = ?
         AND revoked_at IS NULL
         AND (valid_until IS NULL OR valid_until >= ?)
       LIMIT 1`,
      [tenantId, customerId, resourceId, clinicToday]
    );
    return rows[0] ? mapEntitlementRow(rows[0] as Record<string, unknown>) : null;
  }

  async listActiveForCustomer(
    tenantId: string,
    customerId: string,
    clinicToday: string
  ): Promise<ActiveCustomerAssetEntitlement[]> {
    requireTenantId(tenantId, 'ResourceEntitlementRepository.listActiveForCustomer');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceEntitlementRepository');

    if (!pool) {
      const entries: ActiveCustomerAssetEntitlement[] = [];
      for (const ent of this.inMemoryStore.values()) {
        if (
          ent.tenantId !== tenantId ||
          ent.customerId !== customerId ||
          !isEntitlementActive(ent, clinicToday)
        ) {
          continue;
        }
        const asset = await registeredAssetRepo.findById(tenantId, ent.resourceId);
        if (!asset || !asset.isActive) continue;
        entries.push({ entitlement: ent, asset });
      }
      return entries.sort((a, b) => b.entitlement.grantedAt.localeCompare(a.entitlement.grantedAt));
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT e.*,
              r.slug AS res_slug,
              r.resource_kind AS res_kind,
              r.title_ar AS res_title_ar,
              r.title_en AS res_title_en,
              r.description_ar AS res_description_ar,
              r.description_en AS res_description_en,
              r.delivery_mode AS res_delivery_mode,
              r.is_active AS res_is_active
       FROM app_resource_entitlements e
       INNER JOIN app_resources r
         ON r.id = e.resource_id AND r.tenant_id = e.tenant_id
       WHERE e.tenant_id = ? AND e.customer_id = ?
         AND e.revoked_at IS NULL
         AND (e.valid_until IS NULL OR e.valid_until >= ?)
         AND r.is_active = 1
       ORDER BY e.granted_at DESC`,
      [tenantId, customerId, clinicToday]
    );

    return (rows as Record<string, unknown>[]).map((row) => ({
      entitlement: mapEntitlementRow(row),
      asset: {
        id: String(row.resource_id),
        slug: String(row.res_slug),
        resourceKind: String(row.res_kind) as RegisteredAssetDTO['resourceKind'],
        titleAr: String(row.res_title_ar),
        titleEn: String(row.res_title_en),
        descriptionAr: row.res_description_ar ? String(row.res_description_ar) : null,
        descriptionEn: row.res_description_en ? String(row.res_description_en) : null,
        deliveryMode: String(row.res_delivery_mode) as RegisteredAssetDTO['deliveryMode'],
        isActive: Boolean(row.res_is_active),
      },
    }));
  }

  async listAllForCustomer(
    tenantId: string,
    customerId: string
  ): Promise<ActiveCustomerAssetEntitlement[]> {
    requireTenantId(tenantId, 'ResourceEntitlementRepository.listAllForCustomer');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceEntitlementRepository');

    if (!pool) {
      const entries: ActiveCustomerAssetEntitlement[] = [];
      for (const ent of this.inMemoryStore.values()) {
        if (ent.tenantId !== tenantId || ent.customerId !== customerId) continue;
        const asset = await registeredAssetRepo.findById(tenantId, ent.resourceId);
        if (!asset) continue;
        entries.push({ entitlement: ent, asset });
      }
      return entries.sort((a, b) => b.entitlement.grantedAt.localeCompare(a.entitlement.grantedAt));
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT e.*,
              r.slug AS res_slug,
              r.resource_kind AS res_kind,
              r.title_ar AS res_title_ar,
              r.title_en AS res_title_en,
              r.description_ar AS res_description_ar,
              r.description_en AS res_description_en,
              r.delivery_mode AS res_delivery_mode,
              r.is_active AS res_is_active
       FROM app_resource_entitlements e
       INNER JOIN app_resources r
         ON r.id = e.resource_id AND r.tenant_id = e.tenant_id
       WHERE e.tenant_id = ? AND e.customer_id = ?
       ORDER BY e.granted_at DESC`,
      [tenantId, customerId]
    );

    return (rows as Record<string, unknown>[]).map((row) => ({
      entitlement: mapEntitlementRow(row),
      asset: {
        id: String(row.resource_id),
        slug: String(row.res_slug),
        resourceKind: String(row.res_kind) as RegisteredAssetDTO['resourceKind'],
        titleAr: String(row.res_title_ar),
        titleEn: String(row.res_title_en),
        descriptionAr: row.res_description_ar ? String(row.res_description_ar) : null,
        descriptionEn: row.res_description_en ? String(row.res_description_en) : null,
        deliveryMode: String(row.res_delivery_mode) as RegisteredAssetDTO['deliveryMode'],
        isActive: Boolean(row.res_is_active),
      },
    }));
  }

  async countActiveByResource(
    tenantId: string,
    resourceId: string,
    clinicToday: string
  ): Promise<number> {
    requireTenantId(tenantId, 'ResourceEntitlementRepository.countActiveByResource');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceEntitlementRepository');

    if (!pool) {
      let count = 0;
      for (const ent of this.inMemoryStore.values()) {
        if (
          ent.tenantId === tenantId &&
          ent.resourceId === resourceId &&
          isEntitlementActive(ent, clinicToday)
        ) {
          count += 1;
        }
      }
      return count;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS active_count
       FROM app_resource_entitlements
       WHERE tenant_id = ? AND resource_id = ?
         AND revoked_at IS NULL
         AND (valid_until IS NULL OR valid_until >= ?)`,
      [tenantId, resourceId, clinicToday]
    );
    return Number(rows[0]?.active_count ?? 0);
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const resourceEntitlementRepo = new ResourceEntitlementRepository();
