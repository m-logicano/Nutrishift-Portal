import type { RowDataPacket } from 'mysql2/promise';
import {
  type PortalTenantEntity,
  PortalTenantEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import type {
  ITenantRepository,
  PortalTenantDTO,
  SaveTenantInput,
} from '../domain/contracts/tenant-resolver.contract';

export class TenantRepository implements ITenantRepository {
  private inMemoryStore: Map<string, PortalTenantEntity> = new Map();

  private mapRowToDTO(row: Record<string, unknown>): PortalTenantDTO {
    const entity = PortalTenantEntitySchema.parse({
      id: String(row.id),
      name: String(row.name),
      slug: String(row.slug),
      is_active: Boolean(row.is_active),
      backend_strategy: row.backend_strategy,
      erpnext_company_name: row.erpnext_company_name ? String(row.erpnext_company_name) : null,
      erpnext_site_url: row.erpnext_site_url ? String(row.erpnext_site_url) : null,
      erpnext_api_key_encrypted: row.erpnext_api_key_encrypted
        ? String(row.erpnext_api_key_encrypted)
        : null,
      erpnext_api_secret_encrypted: row.erpnext_api_secret_encrypted
        ? String(row.erpnext_api_secret_encrypted)
        : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
      updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
    });

    return {
      id: entity.id,
      name: entity.name,
      slug: entity.slug,
      isActive: entity.is_active,
      backendStrategy: entity.backend_strategy,
      erpnextCompanyName: entity.erpnext_company_name,
      erpnextSiteUrl: entity.erpnext_site_url,
      erpnextApiKeyEncrypted: entity.erpnext_api_key_encrypted,
      erpnextApiSecretEncrypted: entity.erpnext_api_secret_encrypted,
      createdAt: entity.created_at,
      updatedAt: entity.updated_at,
    };
  }

  async findById(id: string): Promise<PortalTenantDTO | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM portal_tenants WHERE id = ? LIMIT 1',
        [id]
      );
      if (rows.length === 0) return null;
      return this.mapRowToDTO(rows[0] as Record<string, unknown>);
    }

    assertMariaDbOrTest(pool, 'TenantRepository');
    const entity = this.inMemoryStore.get(id);
    if (!entity) return null;
    return this.mapRowToDTO(entity as unknown as Record<string, unknown>);
  }

  async findBySlug(slug: string): Promise<PortalTenantDTO | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM portal_tenants WHERE slug = ? LIMIT 1',
        [slug]
      );
      if (rows.length === 0) return null;
      return this.mapRowToDTO(rows[0] as Record<string, unknown>);
    }

    assertMariaDbOrTest(pool, 'TenantRepository');
    const entity = Array.from(this.inMemoryStore.values()).find((t) => t.slug === slug);
    if (!entity) return null;
    return this.mapRowToDTO(entity as unknown as Record<string, unknown>);
  }

  async listActive(): Promise<PortalTenantDTO[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM portal_tenants WHERE is_active = 1 ORDER BY name ASC'
      );
      return rows.map((r) => this.mapRowToDTO(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'TenantRepository');
    return Array.from(this.inMemoryStore.values())
      .filter((t) => t.is_active)
      .map((entity) => this.mapRowToDTO(entity as unknown as Record<string, unknown>));
  }

  async saveTenant(input: SaveTenantInput): Promise<PortalTenantDTO> {
    const now = formatMariaDbDateTime(new Date());
    const entity: PortalTenantEntity = {
      id: input.id,
      name: input.name,
      slug: input.slug,
      is_active: input.isActive ?? true,
      backend_strategy: input.backendStrategy,
      erpnext_company_name: input.erpnextCompanyName ?? null,
      erpnext_site_url: input.erpnextSiteUrl ?? null,
      erpnext_api_key_encrypted: input.erpnextApiKeyEncrypted ?? null,
      erpnext_api_secret_encrypted: input.erpnextApiSecretEncrypted ?? null,
      created_at: now,
      updated_at: now,
    };

    const validated = PortalTenantEntitySchema.parse(entity);
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO portal_tenants (
          id, name, slug, is_active, backend_strategy,
          erpnext_company_name, erpnext_site_url,
          erpnext_api_key_encrypted, erpnext_api_secret_encrypted,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          slug = VALUES(slug),
          is_active = VALUES(is_active),
          backend_strategy = VALUES(backend_strategy),
          erpnext_company_name = VALUES(erpnext_company_name),
          erpnext_site_url = VALUES(erpnext_site_url),
          erpnext_api_key_encrypted = VALUES(erpnext_api_key_encrypted),
          erpnext_api_secret_encrypted = VALUES(erpnext_api_secret_encrypted),
          updated_at = VALUES(updated_at)
      `;
      const params = [
        validated.id,
        validated.name,
        validated.slug,
        validated.is_active ? 1 : 0,
        validated.backend_strategy,
        validated.erpnext_company_name ?? null,
        validated.erpnext_site_url ?? null,
        validated.erpnext_api_key_encrypted ?? null,
        validated.erpnext_api_secret_encrypted ?? null,
        validated.created_at,
        validated.updated_at,
      ];
      await pool.execute(sql, params);
    } else {
      assertMariaDbOrTest(pool, 'TenantRepository');
      this.inMemoryStore.set(validated.id, validated);
    }

    return {
      id: validated.id,
      name: validated.name,
      slug: validated.slug,
      isActive: validated.is_active,
      backendStrategy: validated.backend_strategy,
      erpnextCompanyName: validated.erpnext_company_name,
      erpnextSiteUrl: validated.erpnext_site_url,
      erpnextApiKeyEncrypted: validated.erpnext_api_key_encrypted,
      erpnextApiSecretEncrypted: validated.erpnext_api_secret_encrypted,
      createdAt: validated.created_at,
      updatedAt: validated.updated_at,
    };
  }

  clearInMemory(): void {
    this.inMemoryStore.clear();
  }
}

export const tenantRepository = new TenantRepository();
