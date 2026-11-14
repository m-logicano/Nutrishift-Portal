import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import {
  formatMariaDbDateTime,
  type CommunicationTelegramLinkEntity,
} from '@/server/db/schema';

export interface UpsertTelegramLinkInput {
  tenantId: string;
  patientId: string;
  chatId: string;
  telegramUsername?: string | null;
  providerAccountId?: string | null;
}

function mapRow(row: RowDataPacket): CommunicationTelegramLinkEntity {
  return {
    id: String(row.id),
    tenant_id: String(row.tenant_id),
    patient_id: String(row.patient_id),
    chat_id: String(row.chat_id),
    telegram_username: row.telegram_username ? String(row.telegram_username) : null,
    provider_account_id: row.provider_account_id ? String(row.provider_account_id) : null,
    linked_at: formatMariaDbDateTime(new Date(row.linked_at)),
  };
}

export class TelegramLinkRepository {
  private inMemoryStore = new Map<string, CommunicationTelegramLinkEntity>();

  private buildKey(tenantId: string, patientId: string): string {
    return `${tenantId}:${patientId}`;
  }

  async upsertLink(input: UpsertTelegramLinkInput): Promise<CommunicationTelegramLinkEntity> {
    requireTenantId(input.tenantId, 'TelegramLinkRepository.upsertLink');
    const linkedAt = formatMariaDbDateTime(new Date());
    const pool = getMariaDbPool();

    if (pool) {
      const id = crypto.randomUUID();
      await pool.execute(
        `
        INSERT INTO communication_telegram_links (
          id, tenant_id, patient_id, chat_id, telegram_username, provider_account_id, linked_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          chat_id = VALUES(chat_id),
          telegram_username = VALUES(telegram_username),
          provider_account_id = VALUES(provider_account_id),
          linked_at = VALUES(linked_at)
        `,
        [
          id,
          input.tenantId,
          input.patientId,
          input.chatId,
          input.telegramUsername ?? null,
          input.providerAccountId ?? null,
          linkedAt,
        ]
      );

      const saved = await this.findByPatient(input.tenantId, input.patientId);
      if (!saved) {
        throw new Error(
          `[TelegramLinkRepository] Failed to reload link for tenant=${input.tenantId} patient=${input.patientId}`
        );
      }
      return saved;
    }

    assertMariaDbOrTest(pool, 'TelegramLinkRepository');
    const key = this.buildKey(input.tenantId, input.patientId);
    const existing = this.inMemoryStore.get(key);
    const record: CommunicationTelegramLinkEntity = {
      id: existing?.id ?? crypto.randomUUID(),
      tenant_id: input.tenantId,
      patient_id: input.patientId,
      chat_id: input.chatId,
      telegram_username: input.telegramUsername ?? null,
      provider_account_id: input.providerAccountId ?? null,
      linked_at: linkedAt,
    };
    this.inMemoryStore.set(key, record);
    return record;
  }

  async findByPatient(
    tenantId: string,
    patientId: string
  ): Promise<CommunicationTelegramLinkEntity | null> {
    requireTenantId(tenantId, 'TelegramLinkRepository.findByPatient');
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT * FROM communication_telegram_links WHERE tenant_id = ? AND patient_id = ? LIMIT 1`,
        [tenantId, patientId]
      );
      return rows[0] ? mapRow(rows[0]) : null;
    }

    assertMariaDbOrTest(pool, 'TelegramLinkRepository');
    return this.inMemoryStore.get(this.buildKey(tenantId, patientId)) ?? null;
  }

  async findTenantByChatId(chatId: string): Promise<CommunicationTelegramLinkEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT * FROM communication_telegram_links WHERE chat_id = ? ORDER BY linked_at DESC LIMIT 1`,
        [chatId]
      );
      return rows[0] ? mapRow(rows[0]) : null;
    }

    assertMariaDbOrTest(pool, 'TelegramLinkRepository');
    const matches = Array.from(this.inMemoryStore.values()).filter((item) => item.chat_id === chatId);
    if (matches.length === 0) {
      return null;
    }
    matches.sort((a, b) => b.linked_at.localeCompare(a.linked_at));
    return matches[0];
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const telegramLinkRepo = new TelegramLinkRepository();
