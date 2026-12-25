import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type WorkflowDefinitionEntity,
  WorkflowDefinitionEntitySchema,
  WorkflowNotFoundError,
} from '../../domain/types';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { WorkflowAst } from '../../domain/contracts/workflow-ast.contract';

export interface CreateWorkflowDefinitionInput {
  id?: string;
  tenantId: string;
  name: string;
  description?: string | null;
  triggerEvent: string;
  triggerMode?: 'event' | 'manual' | 'both';
  categoryTag?: string | null;
  astDefinition: WorkflowAst;
  isActive?: boolean;
  version?: number;
  createdBy?: string | null;
}

export interface UpdateWorkflowDefinitionInput {
  name?: string;
  description?: string | null;
  triggerEvent?: string;
  triggerMode?: 'event' | 'manual' | 'both';
  categoryTag?: string | null;
  astDefinition?: WorkflowAst;
  isActive?: boolean;
  version?: number;
}

export class WorkflowDefinitionRepository {
  private inMemoryStore: Map<string, WorkflowDefinitionEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): WorkflowDefinitionEntity {
    let ast: unknown = row.ast_definition;
    if (typeof ast === 'string') {
      try {
        ast = JSON.parse(ast);
      } catch {
        ast = { nodes: [], edges: [] };
      }
    }

    return WorkflowDefinitionEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      name: String(row.name),
      description: row.description ? String(row.description) : null,
      trigger_event: String(row.trigger_event),
      trigger_mode:
        row.trigger_mode === 'manual' || row.trigger_mode === 'both' ? row.trigger_mode : 'event',
      category_tag: row.category_tag ? String(row.category_tag) : null,
      ast_definition: ast,
      is_active: Boolean(row.is_active),
      version: Number(row.version || 1),
      created_by: row.created_by ? String(row.created_by) : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
      updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
      deleted_at: row.deleted_at ? formatMariaDbDateTime(row.deleted_at as string | Date) : null,
    });
  }

  async create(input: CreateWorkflowDefinitionInput): Promise<WorkflowDefinitionEntity> {
    requireTenantId(input.tenantId, 'WorkflowDefinitionRepository.create');
    const id = input.id || `wfd_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const now = formatMariaDbDateTime();

    const entity = WorkflowDefinitionEntitySchema.parse({
      id,
      tenant_id: input.tenantId,
      name: input.name,
      description: input.description ?? null,
      trigger_event: input.triggerEvent,
      trigger_mode: input.triggerMode ?? 'event',
      category_tag: input.categoryTag ?? null,
      ast_definition: input.astDefinition,
      is_active: input.isActive ?? true,
      version: input.version ?? 1,
      created_by: input.createdBy ?? null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO workflow_definitions (
        id, tenant_id, name, description, trigger_event, trigger_mode, category_tag,
        ast_definition, is_active, version, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.tenant_id,
        entity.name,
        entity.description ?? null,
        entity.trigger_event,
        entity.trigger_mode,
        entity.category_tag ?? null,
        JSON.stringify(entity.ast_definition),
        entity.is_active ? 1 : 0,
        entity.version,
        entity.created_by ?? null,
        entity.created_at,
        entity.updated_at,
      ]
    );

    return entity;
  }

  async getById(
    id: string,
    tenantId?: string,
    options?: { readonly includeDeleted?: boolean }
  ): Promise<WorkflowDefinitionEntity | null> {
    const includeDeleted = options?.includeDeleted ?? false;
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      const match = this.inMemoryStore.get(id);
      if (!match) return null;
      if (tenantId && match.tenant_id !== tenantId) return null;
      if (!includeDeleted && match.deleted_at) return null;
      return match;
    }

    const clauses = ['id = ?'];
    const params: string[] = [id];
    if (tenantId) {
      clauses.push('tenant_id = ?');
      params.push(tenantId);
    }
    if (!includeDeleted) {
      clauses.push('deleted_at IS NULL');
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM workflow_definitions WHERE ${clauses.join(' AND ')} LIMIT 1`,
      params
    );
    if (!rows || rows.length === 0) return null;

    return this.mapRowToEntity(rows[0] as Record<string, unknown>);
  }

  async listByTrigger(tenantId: string, triggerEvent: string): Promise<WorkflowDefinitionEntity[]> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.listByTrigger');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values()).filter(
        (w) =>
          w.tenant_id === tenantId &&
          w.trigger_event === triggerEvent &&
          w.is_active &&
          w.trigger_mode !== 'manual' &&
          !w.deleted_at
      );
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM workflow_definitions
       WHERE tenant_id = ? AND trigger_event = ? AND is_active = 1 AND deleted_at IS NULL AND trigger_mode IN ('event', 'both')
       ORDER BY updated_at DESC`,
      [tenantId, triggerEvent]
    );

    return (rows as Record<string, unknown>[]).map((r) => this.mapRowToEntity(r));
  }

  async listManualTriggerable(tenantId: string): Promise<WorkflowDefinitionEntity[]> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.listManualTriggerable');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter(
          (w) =>
            w.tenant_id === tenantId &&
            w.is_active &&
            !w.deleted_at &&
            (w.trigger_mode === 'manual' || w.trigger_mode === 'both')
        )
        .sort((a, b) => a.name.localeCompare(b.name));
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM workflow_definitions
       WHERE tenant_id = ? AND is_active = 1 AND deleted_at IS NULL AND trigger_mode IN ('manual', 'both')
       ORDER BY name ASC`,
      [tenantId]
    );

    return (rows as Record<string, unknown>[]).map((r) => this.mapRowToEntity(r));
  }

  async listAll(tenantId: string): Promise<WorkflowDefinitionEntity[]> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.listAll');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter((w) => w.tenant_id === tenantId && !w.deleted_at)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM workflow_definitions WHERE tenant_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
      [tenantId]
    );

    return (rows as Record<string, unknown>[]).map((r) => this.mapRowToEntity(r));
  }

  async update(id: string, tenantId: string, input: UpdateWorkflowDefinitionInput): Promise<WorkflowDefinitionEntity> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.update');
    const existing = await this.getById(id, tenantId);
    if (!existing) {
      throw new Error(`Workflow definition ${id} not found for tenant ${tenantId}`);
    }

    const now = formatMariaDbDateTime();
    const updatedEntity = WorkflowDefinitionEntitySchema.parse({
      ...existing,
      name: input.name ?? existing.name,
      description: input.description !== undefined ? input.description : existing.description,
      trigger_event: input.triggerEvent ?? existing.trigger_event,
      trigger_mode: input.triggerMode ?? existing.trigger_mode,
      category_tag: input.categoryTag !== undefined ? input.categoryTag : existing.category_tag,
      ast_definition: input.astDefinition ?? existing.ast_definition,
      is_active: input.isActive !== undefined ? input.isActive : existing.is_active,
      version: input.version ?? existing.version + 1,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      this.inMemoryStore.set(id, updatedEntity);
      return updatedEntity;
    }

    await pool.execute(
      `UPDATE workflow_definitions SET
        name = ?, description = ?, trigger_event = ?, trigger_mode = ?, category_tag = ?,
        ast_definition = ?, is_active = ?, version = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
      [
        updatedEntity.name,
        updatedEntity.description ?? null,
        updatedEntity.trigger_event,
        updatedEntity.trigger_mode,
        updatedEntity.category_tag ?? null,
        JSON.stringify(updatedEntity.ast_definition),
        updatedEntity.is_active ? 1 : 0,
        updatedEntity.version,
        updatedEntity.updated_at,
        id,
        tenantId,
      ]
    );

    return updatedEntity;
  }

  /**
   * Soft-deletes a workflow definition by deactivating it and stamping deleted_at.
   * Preserves historical joins from workflow_instances.
   */
  async softDelete(id: string, tenantId: string): Promise<WorkflowDefinitionEntity> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.softDelete');
    const existing = await this.getById(id, tenantId);
    if (!existing) {
      throw new WorkflowNotFoundError(id);
    }

    const now = formatMariaDbDateTime();
    const deletedEntity = WorkflowDefinitionEntitySchema.parse({
      ...existing,
      is_active: false,
      updated_at: now,
      deleted_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      this.inMemoryStore.set(id, deletedEntity);
      return deletedEntity;
    }

    await pool.execute(
      `UPDATE workflow_definitions SET
        is_active = 0, deleted_at = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
      [now, now, id, tenantId]
    );

    return deletedEntity;
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const workflowDefinitionRepo = new WorkflowDefinitionRepository();
