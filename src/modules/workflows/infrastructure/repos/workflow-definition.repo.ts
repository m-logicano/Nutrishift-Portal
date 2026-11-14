import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type WorkflowDefinitionEntity,
  WorkflowDefinitionEntitySchema,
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
  astDefinition: WorkflowAst;
  isActive?: boolean;
  version?: number;
  createdBy?: string | null;
}

export interface UpdateWorkflowDefinitionInput {
  name?: string;
  description?: string | null;
  triggerEvent?: string;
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
      ast_definition: ast,
      is_active: Boolean(row.is_active),
      version: Number(row.version || 1),
      created_by: row.created_by ? String(row.created_by) : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
      updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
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
      ast_definition: input.astDefinition,
      is_active: input.isActive ?? true,
      version: input.version ?? 1,
      created_by: input.createdBy ?? null,
      created_at: now,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO workflow_definitions (
        id, tenant_id, name, description, trigger_event, ast_definition, is_active, version, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.tenant_id,
        entity.name,
        entity.description ?? null,
        entity.trigger_event,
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

  async getById(id: string, tenantId?: string): Promise<WorkflowDefinitionEntity | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      const match = this.inMemoryStore.get(id);
      if (!match) return null;
      if (tenantId && match.tenant_id !== tenantId) return null;
      return match;
    }

    const query = tenantId
      ? 'SELECT * FROM workflow_definitions WHERE id = ? AND tenant_id = ? LIMIT 1'
      : 'SELECT * FROM workflow_definitions WHERE id = ? LIMIT 1';
    const params = tenantId ? [id, tenantId] : [id];

    const [rows] = await pool.execute<RowDataPacket[]>(query, params);
    if (!rows || rows.length === 0) return null;

    return this.mapRowToEntity(rows[0] as Record<string, unknown>);
  }

  async listByTrigger(tenantId: string, triggerEvent: string): Promise<WorkflowDefinitionEntity[]> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.listByTrigger');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values()).filter(
        (w) => w.tenant_id === tenantId && w.trigger_event === triggerEvent && w.is_active
      );
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM workflow_definitions WHERE tenant_id = ? AND trigger_event = ? AND is_active = 1 ORDER BY updated_at DESC',
      [tenantId, triggerEvent]
    );

    return (rows as Record<string, unknown>[]).map((r) => this.mapRowToEntity(r));
  }

  async listAll(tenantId: string): Promise<WorkflowDefinitionEntity[]> {
    requireTenantId(tenantId, 'WorkflowDefinitionRepository.listAll');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowDefinitionRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter((w) => w.tenant_id === tenantId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM workflow_definitions WHERE tenant_id = ? ORDER BY updated_at DESC',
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
        name = ?, description = ?, trigger_event = ?, ast_definition = ?, is_active = ?, version = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ?`,
      [
        updatedEntity.name,
        updatedEntity.description ?? null,
        updatedEntity.trigger_event,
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

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const workflowDefinitionRepo = new WorkflowDefinitionRepository();
