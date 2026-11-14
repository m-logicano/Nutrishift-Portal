import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type WorkflowStepLogEntity,
  WorkflowStepLogEntitySchema,
} from '../../domain/types';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';
import type { WorkflowStepStatus } from '@/config/workflows';

export interface CreateWorkflowStepLogInput {
  id?: string;
  instanceId: string;
  nodeId: string;
  nodeType: string;
  actionId?: string | null;
  status: WorkflowStepStatus;
  inputData?: Record<string, unknown> | null;
  outputData?: Record<string, unknown> | null;
  errorDetails?: string | null;
  durationMs?: number;
  attemptCount?: number;
}

export class WorkflowStepLogRepository {
  private inMemoryStore: Map<string, WorkflowStepLogEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): WorkflowStepLogEntity {
    let inputData = row.input_data;
    if (typeof inputData === 'string') {
      try {
        inputData = JSON.parse(inputData);
      } catch {
        inputData = null;
      }
    }

    let outputData = row.output_data;
    if (typeof outputData === 'string') {
      try {
        outputData = JSON.parse(outputData);
      } catch {
        outputData = null;
      }
    }

    return WorkflowStepLogEntitySchema.parse({
      id: String(row.id),
      instance_id: String(row.instance_id),
      node_id: String(row.node_id),
      node_type: String(row.node_type),
      action_id: row.action_id ? String(row.action_id) : null,
      status: row.status as WorkflowStepStatus,
      input_data: inputData as Record<string, unknown> | null,
      output_data: outputData as Record<string, unknown> | null,
      error_details: row.error_details ? String(row.error_details) : null,
      duration_ms: Number(row.duration_ms || 0),
      attempt_count: Number(row.attempt_count || 1),
      executed_at: formatMariaDbDateTime(row.executed_at as string | Date),
    });
  }

  async create(input: CreateWorkflowStepLogInput): Promise<WorkflowStepLogEntity> {
    const id = input.id || `wsl_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const now = formatMariaDbDateTime();

    const entity = WorkflowStepLogEntitySchema.parse({
      id,
      instance_id: input.instanceId,
      node_id: input.nodeId,
      node_type: input.nodeType,
      action_id: input.actionId ?? null,
      status: input.status,
      input_data: input.inputData ?? null,
      output_data: input.outputData ?? null,
      error_details: input.errorDetails ?? null,
      duration_ms: input.durationMs ?? 0,
      attempt_count: input.attemptCount ?? 1,
      executed_at: now,
    });

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowStepLogRepository');
    if (!pool) {
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO workflow_step_logs (
        id, instance_id, node_id, node_type, action_id, status, input_data, output_data, error_details, duration_ms, attempt_count, executed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.instance_id,
        entity.node_id,
        entity.node_type,
        entity.action_id ?? null,
        entity.status,
        entity.input_data ? JSON.stringify(entity.input_data) : null,
        entity.output_data ? JSON.stringify(entity.output_data) : null,
        entity.error_details ?? null,
        entity.duration_ms,
        entity.attempt_count,
        entity.executed_at,
      ]
    );

    return entity;
  }

  async listByInstance(instanceId: string): Promise<WorkflowStepLogEntity[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowStepLogRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter((l) => l.instance_id === instanceId)
        .sort((a, b) => a.executed_at.localeCompare(b.executed_at));
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM workflow_step_logs WHERE instance_id = ? ORDER BY executed_at ASC',
      [instanceId]
    );

    return (rows as Record<string, unknown>[]).map((r) => this.mapRowToEntity(r));
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const workflowStepLogRepo = new WorkflowStepLogRepository();
