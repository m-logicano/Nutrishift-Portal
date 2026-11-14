import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import {
  CommunicationProviderMetadataEntity,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { CommunicationChannel } from '@/config/communications';

export interface UpsertProviderMetadataInput {
  name: string;
  displayName: string;
  baseUrl: string;
  supportedChannels: CommunicationChannel[];
  documentationUrl?: string | null;
  isActive?: boolean;
  priority?: number;
}

export class ProviderMetadataRepository {
  private inMemoryStore = new Map<string, CommunicationProviderMetadataEntity>();

  async listActiveProviders(): Promise<CommunicationProviderMetadataEntity[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT * FROM communication_providers
        WHERE is_active = 1
        ORDER BY priority ASC, name ASC
      `;
      const [rows] = await pool.query<RowDataPacket[]>(sql);
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'ProviderMetadataRepository');
    const active = Array.from(this.inMemoryStore.values()).filter((p) => p.is_active);
    return active.sort((a, b) => a.priority - b.priority);
  }

  async findByName(name: string): Promise<CommunicationProviderMetadataEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = 'SELECT * FROM communication_providers WHERE name = ? LIMIT 1';
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [name]);
      if (rows && rows.length > 0) {
        return this.mapRowToEntity(rows[0] as Record<string, unknown>);
      }
      return null;
    }

    assertMariaDbOrTest(pool, 'ProviderMetadataRepository');
    return this.inMemoryStore.get(name) || null;
  }

  async upsertProvider(
    input: UpsertProviderMetadataInput
  ): Promise<CommunicationProviderMetadataEntity> {
    const now = formatMariaDbDateTime(new Date());
    const channelsJson = JSON.stringify(input.supportedChannels);
    const isActive = input.isActive !== undefined ? Boolean(input.isActive) : true;
    const priority = input.priority !== undefined ? input.priority : 10;
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO communication_providers (
          id, name, display_name, base_url, supported_channels,
          documentation_url, is_active, priority, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          display_name = VALUES(display_name),
          base_url = VALUES(base_url),
          supported_channels = VALUES(supported_channels),
          documentation_url = VALUES(documentation_url),
          is_active = VALUES(is_active),
          priority = VALUES(priority),
          updated_at = VALUES(updated_at)
      `;
      const id = crypto.randomUUID();
      await pool.execute(sql, [
        id,
        input.name,
        input.displayName,
        input.baseUrl,
        channelsJson,
        input.documentationUrl || null,
        isActive ? 1 : 0,
        priority,
        now,
        now,
      ]);

      const found = await this.findByName(input.name);
      return found!;
    }

    assertMariaDbOrTest(pool, 'ProviderMetadataRepository');
    const existing = this.inMemoryStore.get(input.name);
    const entity: CommunicationProviderMetadataEntity = {
      id: existing ? existing.id : crypto.randomUUID(),
      name: input.name,
      display_name: input.displayName,
      base_url: input.baseUrl,
      supported_channels: input.supportedChannels,
      documentation_url: input.documentationUrl || null,
      is_active: isActive,
      priority,
      created_at: existing ? existing.created_at : now,
      updated_at: now,
    };
    this.inMemoryStore.set(input.name, entity);
    return entity;
  }

  private mapRowToEntity(row: Record<string, unknown>): CommunicationProviderMetadataEntity {
    let channels: CommunicationChannel[] = [];
    if (typeof row.supported_channels === 'string') {
      try {
        channels = JSON.parse(row.supported_channels);
      } catch {
        channels = [];
      }
    } else if (Array.isArray(row.supported_channels)) {
      channels = row.supported_channels as CommunicationChannel[];
    }

    return {
      id: String(row.id),
      name: String(row.name),
      display_name: String(row.display_name),
      base_url: String(row.base_url),
      supported_channels: channels,
      documentation_url: row.documentation_url ? String(row.documentation_url) : null,
      is_active: Boolean(row.is_active),
      priority: Number(row.priority),
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const providerMetadataRepo = new ProviderMetadataRepository();
