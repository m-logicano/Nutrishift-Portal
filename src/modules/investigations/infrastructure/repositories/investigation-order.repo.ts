import crypto from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { assertMariaDbOrTest, getMariaDbPool, isVitestRuntime } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  InvestigationDomain,
  InvestigationOrderStatus,
  OrderItemFulfillmentStatus,
  OrderUrgency,
} from '../../domain/investigation.enums';
import type {
  CreateInvestigationOrderInput,
  InvestigationOrder,
  InvestigationOrderItem,
} from '../../domain/order.types';
import type { IInvestigationOrderRepository } from '../../domain/ports/order.repo.port';
import { ConflictError } from '../../domain/verification-audit';
import {
  buildInPlaceholders,
  toQueryExecutor,
  withMariaDbTransaction,
  type DbSqlParam,
  type QueryExecutor,
} from './mariadb-helpers';

interface OrderRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_number: string;
  patient_id: string;
  practitioner_id: string;
  appointment_id: string | null;
  panel_id: string | null;
  urgency: OrderUrgency;
  clinical_notes: string | null;
  prep_summary_en: string | null;
  prep_summary_ar: string | null;
  status: InvestigationOrderStatus;
  version: number;
  created_by: string;
  created_at: string | Date;
  updated_at: string | Date;
}

interface OrderItemRow extends RowDataPacket {
  id: string;
  order_id: string;
  catalog_item_id: string;
  catalog_code: string;
  test_name_en: string;
  test_name_ar: string;
  domain: InvestigationDomain;
  status: OrderItemFulfillmentStatus;
}

interface CountRow extends RowDataPacket {
  cnt: number;
}

function toIsoString(val: string | Date): string {
  return val instanceof Date ? formatMariaDbDateTime(val) : String(val);
}

function mapOrderItemRow(row: OrderItemRow): InvestigationOrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    catalogItemId: row.catalog_item_id,
    catalogCode: row.catalog_code,
    testNameEn: row.test_name_en,
    testNameAr: row.test_name_ar,
    domain: row.domain,
    status: row.status,
  };
}

function mapOrderRow(
  row: OrderRow,
  itemsByOrderId: ReadonlyMap<string, InvestigationOrderItem[]>
): InvestigationOrder {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderNumber: row.order_number,
    patientId: row.patient_id,
    practitionerId: row.practitioner_id,
    appointmentId: row.appointment_id,
    panelId: row.panel_id,
    urgency: row.urgency,
    clinicalNotes: row.clinical_notes,
    prepSummaryEn: row.prep_summary_en,
    prepSummaryAr: row.prep_summary_ar,
    status: row.status,
    version: Number(row.version),
    items: itemsByOrderId.get(row.id) ?? [],
    createdBy: row.created_by,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export interface InvestigationOrderRepoDeps {
  readonly pool?: Pool | null;
}

export class InvestigationOrderRepository implements IInvestigationOrderRepository {
  constructor(private readonly deps: InvestigationOrderRepoDeps = {}) {}

  private resolveExecutor(): QueryExecutor | null {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationOrderRepository');
    if (!pool && isVitestRuntime()) return null;
    if (!pool) throw new Error('[InvestigationOrderRepository] Pool unavailable.');
    return toQueryExecutor(pool);
  }

  private resolvePool(): Pool {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationOrderRepository');
    if (!pool) throw new Error('[InvestigationOrderRepository] Pool unavailable.');
    return pool;
  }

  private async hydrateOrders(
    exec: QueryExecutor,
    orderRows: readonly OrderRow[]
  ): Promise<readonly InvestigationOrder[]> {
    if (orderRows.length === 0) return [];
    const orderIds = orderRows.map((o) => o.id);
    const itemRows = await exec.queryRows<OrderItemRow[]>(
      `SELECT * FROM investigation_order_items WHERE order_id IN (${buildInPlaceholders(orderIds.length)})`,
      orderIds
    );
    const itemsByOrderId = new Map<string, InvestigationOrderItem[]>();
    for (const row of itemRows) {
      const list = itemsByOrderId.get(row.order_id) ?? [];
      list.push(mapOrderItemRow(row));
      itemsByOrderId.set(row.order_id, list);
    }
    return orderRows.map((row) => mapOrderRow(row, itemsByOrderId));
  }

  private async allocateOrderNumber(tx: QueryExecutor, tenantId: string): Promise<string> {
    const year = new Date().getUTCFullYear();
    const prefix = `${INVESTIGATIONS_CONFIG.orderNumberPrefix}-${year}-`;
    const rows = await tx.queryRows<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM investigation_orders
       WHERE tenant_id = ? AND order_number LIKE ? FOR UPDATE`,
      [tenantId, `${prefix}%`]
    );
    const nextSeq = Number(rows[0]?.cnt ?? 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  async createOrder(params: {
    tenantId: string;
    input: CreateInvestigationOrderInput;
    resolvedItems: readonly Omit<InvestigationOrderItem, 'id' | 'orderId' | 'status'>[];
    prepSummaries: { en: string | null; ar: string | null };
    actorId: string;
  }): Promise<InvestigationOrder> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const orderId = crypto.randomUUID();
      const orderNumber = await this.allocateOrderNumber(tx, params.tenantId);
      const now = formatMariaDbDateTime(new Date());
      const initialStatus: InvestigationOrderStatus = params.input.dispatchPatientUploadLink
        ? 'awaiting_document'
        : 'ordered';

      await tx.execSql(
        `INSERT INTO investigation_orders (
          id, tenant_id, order_number, patient_id, practitioner_id, appointment_id, panel_id,
          urgency, clinical_notes, prep_summary_en, prep_summary_ar, status, version, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [
          orderId, params.tenantId, orderNumber, params.input.patientId, params.input.practitionerId,
          params.input.appointmentId ?? null, params.input.panelId ?? null, params.input.urgency,
          params.input.clinicalNotes ?? null, params.prepSummaries.en, params.prepSummaries.ar,
          initialStatus, params.actorId, now, now,
        ]
      );

      for (const item of params.resolvedItems) {
        await tx.execSql(
          `INSERT INTO investigation_order_items (
            id, order_id, catalog_item_id, catalog_code, test_name_en, test_name_ar, domain, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
          [
            crypto.randomUUID(), orderId, item.catalogItemId, item.catalogCode,
            item.testNameEn, item.testNameAr, item.domain,
          ]
        );
      }

      const saved = await tx.queryRows<OrderRow[]>(
        `SELECT * FROM investigation_orders WHERE id = ? LIMIT 1`,
        [orderId]
      );
      const hydrated = await this.hydrateOrders(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationOrderRepository] Failed to load order ${orderId}`);
      return hydrated[0];
    }, pool);
  }

  async findById(tenantId: string, orderId: string): Promise<InvestigationOrder | null> {
    const exec = this.resolveExecutor();
    if (!exec) return null;
    const rows = await exec.queryRows<OrderRow[]>(
      `SELECT * FROM investigation_orders WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, orderId]
    );
    if (!rows[0]) return null;
    const hydrated = await this.hydrateOrders(exec, [rows[0]]);
    return hydrated[0] ?? null;
  }

  async listByPatient(
    tenantId: string,
    patientId: string
  ): Promise<readonly InvestigationOrder[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const rows = await exec.queryRows<OrderRow[]>(
      `SELECT * FROM investigation_orders
       WHERE tenant_id = ? AND patient_id = ?
       ORDER BY created_at DESC`,
      [tenantId, patientId]
    );
    return this.hydrateOrders(exec, rows);
  }

  async listQueue(
    tenantId: string,
    filter: {
      statuses?: readonly InvestigationOrderStatus[];
      urgency?: OrderUrgency;
      limit?: number;
    }
  ): Promise<readonly InvestigationOrder[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = ['tenant_id = ?'];
    const params: DbSqlParam[] = [tenantId];
    if (filter.statuses && filter.statuses.length > 0) {
      clauses.push(`status IN (${buildInPlaceholders(filter.statuses.length)})`);
      params.push(...filter.statuses);
    }
    if (filter.urgency) {
      clauses.push('urgency = ?');
      params.push(filter.urgency);
    }
    const limit = Math.min(
      Math.max(1, filter.limit ?? INVESTIGATIONS_CONFIG.pagination.defaultPageSize),
      INVESTIGATIONS_CONFIG.pagination.maxPageSize
    );
    const rows = await exec.queryRows<OrderRow[]>(
      `SELECT * FROM investigation_orders
       WHERE ${clauses.join(' AND ')}
       ORDER BY created_at DESC LIMIT ${limit}`,
      params
    );
    return this.hydrateOrders(exec, rows);
  }

  async transitionStatusWithOptimisticLock(params: {
    tenantId: string;
    orderId: string;
    expectedVersion: number;
    nextStatus: InvestigationOrderStatus;
    itemStatusUpdates?: readonly { itemId: string; status: OrderItemFulfillmentStatus }[];
  }): Promise<InvestigationOrder> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const now = formatMariaDbDateTime(new Date());
      const res = await tx.execSql(
        `UPDATE investigation_orders
         SET status = ?, version = version + 1, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND version = ?`,
        [params.nextStatus, now, params.orderId, params.tenantId, params.expectedVersion]
      );
      if (res.affectedRows === 0) {
        throw new ConflictError(
          `Concurrent modification detected on investigation order ${params.orderId}. Reload and retry.`
        );
      }

      for (const update of params.itemStatusUpdates ?? []) {
        await tx.execSql(
          `UPDATE investigation_order_items SET status = ? WHERE id = ? AND order_id = ?`,
          [update.status, update.itemId, params.orderId]
        );
      }

      const saved = await tx.queryRows<OrderRow[]>(
        `SELECT * FROM investigation_orders WHERE id = ? LIMIT 1`,
        [params.orderId]
      );
      const hydrated = await this.hydrateOrders(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationOrderRepository] Order ${params.orderId} missing.`);
      return hydrated[0];
    }, pool);
  }
}

export const investigationOrderRepository = new InvestigationOrderRepository();
