import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type WorkflowPendingWebhookEntity,
  WorkflowPendingWebhookEntitySchema,
} from '../../domain/types';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { WEBHOOK_STATUSES, WebhookStatus } from '@/config/workflows';

export interface CreatePendingWebhookInput {
  id?: string;
  instanceId: string;
  nodeId: string;
  tenantId: string;
  correlationKey?: string;
  expiresInSeconds?: number;
}

export class WorkflowWebhookRepository {
  private inMemoryStore: Map<string, WorkflowPendingWebhookEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): WorkflowPendingWebhookEntity {
    let receivedPayload = row.received_payload;
    if (typeof receivedPayload === 'string') {
      try {
        receivedPayload = JSON.parse(receivedPayload);
      } catch {
        receivedPayload = null;
      }
    }

    return WorkflowPendingWebhookEntitySchema.parse({
      id: String(row.id),
      instance_id: String(row.instance_id),
      node_id: String(row.node_id),
      tenant_id: String(row.tenant_id),
      correlation_key: String(row.correlation_key),
      received_payload: receivedPayload as Record<string, unknown> | null,
      status: row.status as WebhookStatus,
      expires_at: formatMariaDbDateTime(row.expires_at as string | Date),
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
      resolved_at: row.resolved_at ? formatMariaDbDateTime(row.resolved_at as string | Date) : null,
    });
  }

  async create(input: CreatePendingWebhookInput): Promise<WorkflowPendingWebhookEntity> {
    requireTenantId(input.tenantId, 'WorkflowWebhookRepository.create');
    const id = input.id || `wpw_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const correlationKey = input.correlationKey || `cor_${crypto.randomBytes(16).toString('hex')}`;
    const now = new Date();
    const expiresIn = input.expiresInSeconds ?? 172800; // default 48h
    const expiresDate = new Date(now.getTime() + expiresIn * 1000);

    const entity = WorkflowPendingWebhookEntitySchema.parse({
      id,
      instance_id: input.instanceId,
      node_id: input.nodeId,
      tenant_id: input.tenantId,
      correlation_key: correlationKey,
      received_payload: null,
      status: WEBHOOK_STATUSES.PENDING,
      expires_at: formatMariaDbDateTime(expiresDate),
      created_at: formatMariaDbDateTime(now),
      resolved_at: null,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowWebhookRepository');
    if (!pool) {
      this.inMemoryStore.set(correlationKey, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO workflow_pending_webhooks (
        id, instance_id, node_id, tenant_id, correlation_key, received_payload, status, expires_at, created_at, resolved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.instance_id,
        entity.node_id,
        entity.tenant_id,
        entity.correlation_key,
        null,
        entity.status,
        entity.expires_at,
        entity.created_at,
        entity.resolved_at ?? null,
      ]
    );

    return entity;
  }

  async getByCorrelationKey(correlationKey: string): Promise<WorkflowPendingWebhookEntity | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowWebhookRepository');
    if (!pool) {
      return this.inMemoryStore.get(correlationKey) ?? null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM workflow_pending_webhooks WHERE correlation_key = ? LIMIT 1',
      [correlationKey]
    );

    if (!rows || rows.length === 0) return null;
    return this.mapRowToEntity(rows[0] as Record<string, unknown>);
  }

  async resolve(correlationKey: string, payload: Record<string, unknown>): Promise<WorkflowPendingWebhookEntity> {
    const existing = await this.getByCorrelationKey(correlationKey);
    if (!existing) {
      throw new Error(`Pending webhook correlation key ${correlationKey} not found`);
    }

    const now = formatMariaDbDateTime();
    const resolvedEntity = WorkflowPendingWebhookEntitySchema.parse({
      ...existing,
      received_payload: payload,
      status: WEBHOOK_STATUSES.RESOLVED,
      resolved_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowWebhookRepository');
    if (!pool) {
      this.inMemoryStore.set(correlationKey, resolvedEntity);
      return resolvedEntity;
    }

    await pool.execute(
      `UPDATE workflow_pending_webhooks SET
        received_payload = ?, status = ?, resolved_at = ?
      WHERE correlation_key = ?`,
      [
        JSON.stringify(resolvedEntity.received_payload),
        resolvedEntity.status,
        resolvedEntity.resolved_at ?? null,
        correlationKey,
      ]
    );

    return resolvedEntity;
  }

  async expire(correlationKey: string): Promise<WorkflowPendingWebhookEntity> {
    const existing = await this.getByCorrelationKey(correlationKey);
    if (!existing) {
      throw new Error(`Pending webhook correlation key ${correlationKey} not found`);
    }

    const expiredEntity = WorkflowPendingWebhookEntitySchema.parse({
      ...existing,
      status: WEBHOOK_STATUSES.EXPIRED,
      resolved_at: formatMariaDbDateTime(),
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowWebhookRepository');
    if (!pool) {
      this.inMemoryStore.set(correlationKey, expiredEntity);
      return expiredEntity;
    }

    await pool.execute(
      'UPDATE workflow_pending_webhooks SET status = ?, resolved_at = ? WHERE correlation_key = ?',
      [expiredEntity.status, expiredEntity.resolved_at ?? null, correlationKey]
    );

    return expiredEntity;
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const workflowWebhookRepo = new WorkflowWebhookRepository();
