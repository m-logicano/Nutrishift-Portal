import crypto from 'node:crypto';
import type { RowDataPacket, PoolConnection } from 'mysql2/promise';
import {
  type WorkflowInstanceEntity,
  WorkflowInstanceEntitySchema,
} from '../../domain/types';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { WORKFLOW_STATUSES, WorkflowStatus } from '@/config/workflows';

export interface CreateWorkflowInstanceInput {
  id?: string;
  workflowId: string;
  tenantId: string;
  triggerEvent: string;
  initialPayload: Record<string, unknown>;
  initialContext?: Record<string, unknown>;
  status?: WorkflowStatus;
}

export interface UpdateWorkflowInstanceStateInput {
  status?: WorkflowStatus;
  currentNodeId?: string | null;
  currentContext?: Record<string, unknown>;
  errorMessage?: string | null;
  completedAt?: string | null;
}

export class WorkflowInstanceRepository {
  private inMemoryStore: Map<string, WorkflowInstanceEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): WorkflowInstanceEntity {
    let initialPayload = row.initial_payload;
    if (typeof initialPayload === 'string') {
      try {
        initialPayload = JSON.parse(initialPayload);
      } catch {
        initialPayload = {};
      }
    }

    let currentContext = row.current_context;
    if (typeof currentContext === 'string') {
      try {
        currentContext = JSON.parse(currentContext);
      } catch {
        currentContext = {};
      }
    }

    return WorkflowInstanceEntitySchema.parse({
      id: String(row.id),
      workflow_id: String(row.workflow_id),
      tenant_id: String(row.tenant_id),
      status: row.status as WorkflowStatus,
      trigger_event: String(row.trigger_event),
      initial_payload: initialPayload as Record<string, unknown>,
      current_context: currentContext as Record<string, unknown>,
      current_node_id: row.current_node_id ? String(row.current_node_id) : null,
      error_message: row.error_message ? String(row.error_message) : null,
      started_at: formatMariaDbDateTime(row.started_at as string | Date),
      completed_at: row.completed_at ? formatMariaDbDateTime(row.completed_at as string | Date) : null,
      updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
    });
  }

  async create(input: CreateWorkflowInstanceInput): Promise<WorkflowInstanceEntity> {
    requireTenantId(input.tenantId, 'WorkflowInstanceRepository.create');
    const id = input.id || `wfi_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const now = formatMariaDbDateTime();

    const entity = WorkflowInstanceEntitySchema.parse({
      id,
      workflow_id: input.workflowId,
      tenant_id: input.tenantId,
      status: input.status ?? WORKFLOW_STATUSES.PENDING,
      trigger_event: input.triggerEvent,
      initial_payload: input.initialPayload,
      current_context: input.initialContext ?? input.initialPayload,
      current_node_id: null,
      error_message: null,
      started_at: now,
      completed_at: null,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO workflow_instances (
        id, workflow_id, tenant_id, status, trigger_event, initial_payload, current_context, current_node_id, error_message, started_at, completed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.workflow_id,
        entity.tenant_id,
        entity.status,
        entity.trigger_event,
        JSON.stringify(entity.initial_payload),
        JSON.stringify(entity.current_context),
        entity.current_node_id ?? null,
        entity.error_message ?? null,
        entity.started_at,
        entity.completed_at ?? null,
        entity.updated_at,
      ]
    );

    return entity;
  }

  /**
   * Creates a workflow instance inside an existing transaction connection.
   * Required for Transactional Outbox atomicity.
   */
  async createWithConnection(
    connection: PoolConnection,
    input: CreateWorkflowInstanceInput
  ): Promise<WorkflowInstanceEntity> {
    requireTenantId(input.tenantId, 'WorkflowInstanceRepository.createWithConnection');
    const id = input.id || `wfi_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const now = formatMariaDbDateTime();

    const entity = WorkflowInstanceEntitySchema.parse({
      id,
      workflow_id: input.workflowId,
      tenant_id: input.tenantId,
      status: input.status ?? WORKFLOW_STATUSES.PENDING,
      trigger_event: input.triggerEvent,
      initial_payload: input.initialPayload,
      current_context: input.initialContext ?? input.initialPayload,
      current_node_id: null,
      error_message: null,
      started_at: now,
      completed_at: null,
      updated_at: now,
    });

    await connection.execute(
      `INSERT INTO workflow_instances (
        id, workflow_id, tenant_id, status, trigger_event, initial_payload, current_context, current_node_id, error_message, started_at, completed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.workflow_id,
        entity.tenant_id,
        entity.status,
        entity.trigger_event,
        JSON.stringify(entity.initial_payload),
        JSON.stringify(entity.current_context),
        entity.current_node_id ?? null,
        entity.error_message ?? null,
        entity.started_at,
        entity.completed_at ?? null,
        entity.updated_at,
      ]
    );

    return entity;
  }

  async getById(id: string, tenantId?: string): Promise<WorkflowInstanceEntity | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      const match = this.inMemoryStore.get(id);
      if (!match) return null;
      if (tenantId && match.tenant_id !== tenantId) return null;
      return match;
    }

    const query = tenantId
      ? 'SELECT * FROM workflow_instances WHERE id = ? AND tenant_id = ? LIMIT 1'
      : 'SELECT * FROM workflow_instances WHERE id = ? LIMIT 1';
    const params = tenantId ? [id, tenantId] : [id];

    const [rows] = await pool.execute<RowDataPacket[]>(query, params);
    if (!rows || rows.length === 0) return null;

    return this.mapRowToEntity(rows[0] as Record<string, unknown>);
  }

  async listRecent(tenantId: string, limit = 50): Promise<WorkflowInstanceEntity[]> {
    requireTenantId(tenantId, 'WorkflowInstanceRepository.listRecent');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter((i) => i.tenant_id === tenantId)
        .sort((a, b) => b.started_at.localeCompare(a.started_at))
        .slice(0, limit);
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM workflow_instances WHERE tenant_id = ? ORDER BY started_at DESC LIMIT ?',
      [tenantId, limit]
    );

    return (rows as Record<string, unknown>[]).map((r) => this.mapRowToEntity(r));
  }

  async updateState(id: string, tenantId: string, input: UpdateWorkflowInstanceStateInput): Promise<WorkflowInstanceEntity> {
    requireTenantId(tenantId, 'WorkflowInstanceRepository.updateState');
    const existing = await this.getById(id, tenantId);
    if (!existing) {
      throw new Error(`Workflow instance ${id} not found for tenant ${tenantId}`);
    }

    const now = formatMariaDbDateTime();
    const updatedEntity = WorkflowInstanceEntitySchema.parse({
      ...existing,
      status: input.status ?? existing.status,
      current_node_id: input.currentNodeId !== undefined ? input.currentNodeId : existing.current_node_id,
      current_context: input.currentContext ?? existing.current_context,
      error_message: input.errorMessage !== undefined ? input.errorMessage : existing.error_message,
      completed_at: input.completedAt !== undefined ? input.completedAt : existing.completed_at,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      this.inMemoryStore.set(id, updatedEntity);
      return updatedEntity;
    }

    await pool.execute(
      `UPDATE workflow_instances SET
        status = ?, current_node_id = ?, current_context = ?, error_message = ?, completed_at = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ?`,
      [
        updatedEntity.status,
        updatedEntity.current_node_id ?? null,
        JSON.stringify(updatedEntity.current_context),
        updatedEntity.error_message ?? null,
        updatedEntity.completed_at ?? null,
        updatedEntity.updated_at,
        id,
        tenantId,
      ]
    );

    return updatedEntity;
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const workflowInstanceRepo = new WorkflowInstanceRepository();
