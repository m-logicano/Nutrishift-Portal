import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getMariaDbPool } from '@/server/db/pool';

export type DbSqlParam = string | number | boolean | Date | Buffer | null;

export interface QueryExecutor {
  queryRows<T extends RowDataPacket[]>(sql: string, params?: readonly DbSqlParam[]): Promise<T>;
  execSql(sql: string, params?: readonly DbSqlParam[]): Promise<ResultSetHeader>;
}

/**
 * Wraps a MariaDB Pool or PoolConnection into a unified typed QueryExecutor.
 */
export function toQueryExecutor(target: Pool | PoolConnection): QueryExecutor {
  return {
    async queryRows<T extends RowDataPacket[]>(
      sql: string,
      params: readonly DbSqlParam[] = []
    ): Promise<T> {
      const [rows] = await target.execute<T>(sql, [...params]);
      return rows;
    },
    async execSql(sql: string, params: readonly DbSqlParam[] = []): Promise<ResultSetHeader> {
      const [header] = await target.execute<ResultSetHeader>(sql, [...params]);
      return header;
    },
  };
}

/**
 * Runs a transactional unit of work against MariaDB, rolling back loudly on any error.
 */
export async function withMariaDbTransaction<T>(
  work: (tx: QueryExecutor) => Promise<T>,
  poolOverride?: Pool | null
): Promise<T> {
  const pool = poolOverride ?? getMariaDbPool();
  if (!pool) {
    throw new Error('[MariaDB] Pool is unavailable; cannot start transaction.');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(toQueryExecutor(conn));
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // Preserve original root error if rollback also fails on broken socket
    }
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * Parses JSON columns returned as either string or hydrated object from mysql2.
 */
export function parseJsonColumn<T>(raw: unknown, fieldName: string): T {
  if (raw === null || raw === undefined) {
    throw new Error(`[MariaDB] Required JSON column "${fieldName}" is null or undefined.`);
  }
  if (typeof raw === 'string') {
    return JSON.parse(raw) as T;
  }
  return raw as T;
}

/**
 * Parses nullable JSON columns without swallowing malformed payloads.
 */
export function parseOptionalJsonColumn<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length === 0 ? null : (JSON.parse(trimmed) as T);
  }
  return raw as T;
}

/**
 * Generates comma-separated SQL IN placeholders for parameterized array bindings.
 */
export function buildInPlaceholders(count: number): string {
  if (count <= 0) {
    throw new Error('[MariaDB] buildInPlaceholders requires a positive item count.');
  }
  return Array.from({ length: count }, () => '?').join(', ');
}
