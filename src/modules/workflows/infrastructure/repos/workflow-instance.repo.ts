import crypto from 'node:crypto';
import type { RowDataPacket, PoolConnection } from 'mysql2/promise';
import {
  type WorkflowInstanceEntity,
  WorkflowInstanceEntitySchema,
} from '../../domain/types';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import {
  WORKFLOW_CONFIG,
  WORKFLOW_IN_FLIGHT_STATUSES,
  WORKFLOW_STATUSES,
  WorkflowStatus,
} from '@/config/workflows';

export interface CreateWorkflowInstanceInput {
  id?: string;
  workflowId: string;
  tenantId: string;
  triggerEvent: string;
  subjectPatientId?: string | null;
  subjectAppointmentId?: string | null;
  dedupKey?: string | null;
  initialPayload: Record<string, unknown>;
  initialContext?: Record<string, unknown>;
  status?: WorkflowStatus;
}

export interface WorkflowInstanceListRow extends WorkflowInstanceEntity {
  workflow_name: string | null;
}

export interface ListLedgerInstancesFilters {
  readonly workflowId?: string;
  readonly status?: WorkflowStatus;
  readonly limit?: number;
}

export interface AppointmentWorkflowSummary {
  totalRuns: number;
  completedCount: number;
  failedCount: number;
  runningCount: number;
  latestStatus: WorkflowStatus;
}

export interface UpdateWorkflowInstanceStateInput {
  status?: WorkflowStatus;
  currentNodeId?: string | null;
  currentContext?: Record<string, unknown>;
  errorMessage?: string | null;
  completedAt?: string | null;
}

function extractSubjectId(
  explicit: string | null | undefined,
  payload: Record<string, unknown>,
  key: 'patientId' | 'appointmentId'
): string | null {
  if (explicit && explicit.trim()) return explicit.trim().slice(0, 64);
  const raw = payload[key];
  if (typeof raw === 'string' && raw.trim()) return raw.trim().slice(0, 64);
  return null;
}

function isDuplicateEntryError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  const errno = (err as { errno?: unknown }).errno;
  return code === 'ER_DUP_ENTRY' || errno === 1062;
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
      subject_patient_id: row.subject_patient_id ? String(row.subject_patient_id) : null,
      subject_appointment_id: row.subject_appointment_id ? String(row.subject_appointment_id) : null,
      dedup_key: row.dedup_key ? String(row.dedup_key) : null,
      initial_payload: initialPayload as Record<string, unknown>,
      current_context: currentContext as Record<string, unknown>,
      current_node_id: row.current_node_id ? String(row.current_node_id) : null,
      error_message: row.error_message ? String(row.error_message) : null,
      started_at: formatMariaDbDateTime(row.started_at as string | Date),
      completed_at: row.completed_at ? formatMariaDbDateTime(row.completed_at as string | Date) : null,
      updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
    });
  }

  private buildEntity(input: CreateWorkflowInstanceInput): WorkflowInstanceEntity {
    const id = input.id || `wfi_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const now = formatMariaDbDateTime();
    const subjectPatientId = extractSubjectId(input.subjectPatientId, input.initialPayload, 'patientId');
    const subjectAppointmentId = extractSubjectId(
      input.subjectAppointmentId,
      input.initialPayload,
      'appointmentId'
    );
    const dedupKey = input.dedupKey?.trim() ? input.dedupKey.trim().slice(0, 160) : null;

    return WorkflowInstanceEntitySchema.parse({
      id,
      workflow_id: input.workflowId,
      tenant_id: input.tenantId,
      status: input.status ?? WORKFLOW_STATUSES.PENDING,
      trigger_event: input.triggerEvent,
      subject_patient_id: subjectPatientId,
      subject_appointment_id: subjectAppointmentId,
      dedup_key: dedupKey,
      initial_payload: input.initialPayload,
      current_context: input.initialContext ?? input.initialPayload,
      current_node_id: null,
      error_message: null,
      started_at: now,
      completed_at: null,
      updated_at: now,
    });
  }

  private hasInMemoryDuplicate(entity: WorkflowInstanceEntity): boolean {
    if (!entity.dedup_key) return false;
    for (const existing of this.inMemoryStore.values()) {
      if (
        existing.tenant_id === entity.tenant_id &&
        existing.workflow_id === entity.workflow_id &&
        existing.dedup_key === entity.dedup_key
      ) {
        return true;
      }
    }
    return false;
  }

  async create(input: CreateWorkflowInstanceInput): Promise<WorkflowInstanceEntity> {
    requireTenantId(input.tenantId, 'WorkflowInstanceRepository.create');
    const entity = this.buildEntity(input);

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      if (this.hasInMemoryDuplicate(entity)) {
        throw Object.assign(new Error('Duplicate workflow dedup_key'), { code: 'ER_DUP_ENTRY' });
      }
      this.inMemoryStore.set(entity.id, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO workflow_instances (
        id, workflow_id, tenant_id, status, trigger_event, subject_patient_id, subject_appointment_id, dedup_key, initial_payload, current_context, current_node_id, error_message, started_at, completed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.workflow_id,
        entity.tenant_id,
        entity.status,
        entity.trigger_event,
        entity.subject_patient_id ?? null,
        entity.subject_appointment_id ?? null,
        entity.dedup_key ?? null,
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

  async createOrIgnore(input: CreateWorkflowInstanceInput): Promise<WorkflowInstanceEntity | null> {
    try {
      return await this.create(input);
    } catch (err) {
      if (isDuplicateEntryError(err)) {
        return null;
      }
      throw err;
    }
  }

  /**
   * Creates a workflow instance inside an existing transaction connection.
   * Returns null if a non-null dedup_key already exists for (tenant, workflow).
   */
  async createWithConnection(
    connection: PoolConnection,
    input: CreateWorkflowInstanceInput
  ): Promise<WorkflowInstanceEntity | null> {
    requireTenantId(input.tenantId, 'WorkflowInstanceRepository.createWithConnection');
    const entity = this.buildEntity(input);

    try {
      await connection.execute(
        `INSERT INTO workflow_instances (
          id, workflow_id, tenant_id, status, trigger_event, subject_patient_id, subject_appointment_id, dedup_key, initial_payload, current_context, current_node_id, error_message, started_at, completed_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          entity.id,
          entity.workflow_id,
          entity.tenant_id,
          entity.status,
          entity.trigger_event,
          entity.subject_patient_id ?? null,
          entity.subject_appointment_id ?? null,
          entity.dedup_key ?? null,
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
    } catch (err) {
      if (isDuplicateEntryError(err)) {
        return null;
      }
      throw err;
    }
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

  async listByPatient(
    tenantId: string,
    patientId: string,
    options?: { readonly appointmentId?: string; readonly limit?: number }
  ): Promise<WorkflowInstanceListRow[]> {
    requireTenantId(tenantId, 'WorkflowInstanceRepository.listByPatient');
    const cleanPatientId = patientId.trim();
    const cleanAppointmentId = options?.appointmentId?.trim();
    const limit = Math.min(Math.max(options?.limit ?? 50, 1), 100);

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter(
          (i) =>
            i.tenant_id === tenantId &&
            i.subject_patient_id === cleanPatientId &&
            (!cleanAppointmentId || i.subject_appointment_id === cleanAppointmentId)
        )
        .sort((a, b) => b.started_at.localeCompare(a.started_at))
        .slice(0, limit)
        .map((entity) => ({ ...entity, workflow_name: null }));
    }

    const whereClause = cleanAppointmentId
      ? 'wi.tenant_id = ? AND wi.subject_patient_id = ? AND wi.subject_appointment_id = ?'
      : 'wi.tenant_id = ? AND wi.subject_patient_id = ?';
    const params = cleanAppointmentId
      ? [tenantId, cleanPatientId, cleanAppointmentId, limit]
      : [tenantId, cleanPatientId, limit];

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT wi.*, wd.name AS workflow_name
       FROM workflow_instances wi
       LEFT JOIN workflow_definitions wd
         ON wd.id = wi.workflow_id AND wd.tenant_id = wi.tenant_id
       WHERE ${whereClause}
       ORDER BY wi.started_at DESC
       LIMIT ?`,
      params
    );

    return (rows as Record<string, unknown>[]).map((r) => ({
      ...this.mapRowToEntity(r),
      workflow_name: r.workflow_name ? String(r.workflow_name) : null,
    }));
  }

  async getSummaryByAppointments(
    tenantId: string,
    appointmentIds: readonly string[]
  ): Promise<Record<string, AppointmentWorkflowSummary>> {
    requireTenantId(tenantId, 'WorkflowInstanceRepository.getSummaryByAppointments');
    const uniqueIds = Array.from(new Set(appointmentIds.map((id) => id.trim()).filter(Boolean)));
    if (uniqueIds.length === 0) return {};

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      const grouped = new Map<string, WorkflowInstanceEntity[]>();
      for (const inst of this.inMemoryStore.values()) {
        if (
          inst.tenant_id !== tenantId ||
          !inst.subject_appointment_id ||
          !uniqueIds.includes(inst.subject_appointment_id)
        ) {
          continue;
        }
        const list = grouped.get(inst.subject_appointment_id) ?? [];
        list.push(inst);
        grouped.set(inst.subject_appointment_id, list);
      }
      const out: Record<string, AppointmentWorkflowSummary> = {};
      for (const [apptId, items] of grouped.entries()) {
        items.sort((a, b) => b.started_at.localeCompare(a.started_at));
        out[apptId] = {
          totalRuns: items.length,
          completedCount: items.filter((i) => i.status === WORKFLOW_STATUSES.COMPLETED).length,
          failedCount: items.filter((i) => i.status === WORKFLOW_STATUSES.FAILED).length,
          runningCount: items.filter(
            (i) => i.status === WORKFLOW_STATUSES.RUNNING || i.status === WORKFLOW_STATUSES.PENDING
          ).length,
          latestStatus: items[0].status,
        };
      }
      return out;
    }

    const placeholders = uniqueIds.map(() => '?').join(', ');
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         subject_appointment_id,
         COUNT(*) AS total_runs,
         SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_count,
         SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) AS failed_count,
         SUM(CASE WHEN status IN ('PENDING', 'RUNNING') THEN 1 ELSE 0 END) AS running_count,
         SUBSTRING_INDEX(GROUP_CONCAT(status ORDER BY started_at DESC SEPARATOR ','), ',', 1) AS latest_status
       FROM workflow_instances
       WHERE tenant_id = ? AND subject_appointment_id IN (${placeholders})
       GROUP BY subject_appointment_id`,
      [tenantId, ...uniqueIds]
    );

    const summaries: Record<string, AppointmentWorkflowSummary> = {};
    for (const row of rows as Record<string, unknown>[]) {
      const apptId = row.subject_appointment_id ? String(row.subject_appointment_id) : '';
      if (!apptId) continue;
      summaries[apptId] = {
        totalRuns: Number(row.total_runs ?? 0),
        completedCount: Number(row.completed_count ?? 0),
        failedCount: Number(row.failed_count ?? 0),
        runningCount: Number(row.running_count ?? 0),
        latestStatus: String(row.latest_status || WORKFLOW_STATUSES.PENDING) as WorkflowStatus,
      };
    }
    return summaries;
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

  /**
   * Counts executions that are currently PENDING, RUNNING, or SUSPENDED for a workflow.
   * Used to prevent deleting a workflow while in-flight runs depend on its definition.
   */
  async countInFlightByWorkflow(workflowId: string, tenantId: string): Promise<number> {
    requireTenantId(tenantId, 'WorkflowInstanceRepository.countInFlightByWorkflow');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values()).filter(
        (i) =>
          i.tenant_id === tenantId &&
          i.workflow_id === workflowId &&
          WORKFLOW_IN_FLIGHT_STATUSES.includes(i.status)
      ).length;
    }

    const placeholders = WORKFLOW_IN_FLIGHT_STATUSES.map(() => '?').join(', ');
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt
       FROM workflow_instances
       WHERE tenant_id = ? AND workflow_id = ? AND status IN (${placeholders})`,
      [tenantId, workflowId, ...WORKFLOW_IN_FLIGHT_STATUSES]
    );
    return Number((rows[0] as Record<string, unknown> | undefined)?.cnt ?? 0);
  }

  /**
   * Lists workflow execution instances for the admin executions ledger.
   * Intentionally LEFT JOINs workflow_definitions without filtering deleted_at so
   * historical runs retain their workflow name after a workflow is soft-deleted.
   */
  async listForLedger(
    tenantId: string,
    filters?: ListLedgerInstancesFilters
  ): Promise<WorkflowInstanceListRow[]> {
    requireTenantId(tenantId, 'WorkflowInstanceRepository.listForLedger');
    const limit = Math.min(
      Math.max(filters?.limit ?? WORKFLOW_CONFIG.DEFAULT_EXECUTIONS_LIMIT, 1),
      WORKFLOW_CONFIG.MAX_EXECUTIONS_LIMIT
    );
    const workflowId = filters?.workflowId?.trim() || undefined;
    const status = filters?.status;

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'WorkflowInstanceRepository');
    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter(
          (i) =>
            i.tenant_id === tenantId &&
            (!workflowId || i.workflow_id === workflowId) &&
            (!status || i.status === status)
        )
        .sort((a, b) => b.started_at.localeCompare(a.started_at))
        .slice(0, limit)
        .map((entity) => ({ ...entity, workflow_name: null }));
    }

    const conditions = ['wi.tenant_id = ?'];
    const params: Array<string | number> = [tenantId];
    if (workflowId) {
      conditions.push('wi.workflow_id = ?');
      params.push(workflowId);
    }
    if (status) {
      conditions.push('wi.status = ?');
      params.push(status);
    }
    params.push(limit);

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT wi.*, wd.name AS workflow_name
       FROM workflow_instances wi
       LEFT JOIN workflow_definitions wd
         ON wd.id = wi.workflow_id AND wd.tenant_id = wi.tenant_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY wi.started_at DESC
       LIMIT ?`,
      params
    );

    return (rows as Record<string, unknown>[]).map((r) => ({
      ...this.mapRowToEntity(r),
      workflow_name: r.workflow_name ? String(r.workflow_name) : null,
    }));
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const workflowInstanceRepo = new WorkflowInstanceRepository();
