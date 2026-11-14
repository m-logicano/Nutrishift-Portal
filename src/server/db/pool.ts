import mysql, { type Pool, type PoolOptions, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';

const globalForDb = globalThis as unknown as {
  mariaDbPool: Pool | null | undefined;
};

/**
 * Parses connection parameters from DATABASE_URL or individual environment variables.
 */
function getPoolConfig(): PoolOptions | null {
  const dbUrl = process.env.DATABASE_URL || process.env.MARIADB_URL;

  if (dbUrl) {
    try {
      const parsed = new URL(dbUrl);
      return {
        host: parsed.hostname,
        port: parseInt(parsed.port || '3306', 10),
        user: decodeURIComponent(parsed.username || 'root'),
        password: decodeURIComponent(parsed.password || ''),
        database: parsed.pathname.replace(/^\//, ''),
        waitForConnections: true,
        connectionLimit: 15,
        queueLimit: 0,
        timezone: '+02:00', // Africa/Cairo timezone
        charset: 'utf8mb4',
      };
    } catch {
      // Fall through to individual variables
    }
  }

  if (process.env.MARIADB_HOST || process.env.MYSQL_HOST) {
    return {
      host: process.env.MARIADB_HOST || process.env.MYSQL_HOST || '127.0.0.1',
      port: parseInt(process.env.MARIADB_PORT || process.env.MYSQL_PORT || '3306', 10),
      user: process.env.MARIADB_USER || process.env.MYSQL_USER || 'root',
      password: process.env.MARIADB_PASSWORD || process.env.MYSQL_PASSWORD || '',
      database: process.env.MARIADB_DATABASE || process.env.MYSQL_DATABASE || 'nutrishift',
      waitForConnections: true,
      connectionLimit: 15,
      queueLimit: 0,
      timezone: '+02:00',
      charset: 'utf8mb4',
    };
  }

  return null;
}

/**
 * Returns whether MariaDB database connection credentials are configured in the environment.
 */
export function isMariaDbConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
    process.env.MARIADB_URL ||
    process.env.MARIADB_HOST ||
    process.env.MYSQL_HOST
  );
}

/**
 * Returns the shared MariaDB connection pool singleton.
 * Returns null if MariaDB connection credentials are not configured.
 */
export function getMariaDbPool(): Pool | null {
  if (globalForDb.mariaDbPool) {
    return globalForDb.mariaDbPool;
  }

  const config = getPoolConfig();
  if (!config) {
    globalForDb.mariaDbPool = null;
    return null;
  }

  try {
    globalForDb.mariaDbPool = mysql.createPool(config);
  } catch (err) {
    console.error('[MariaDB Pool] Failed to create connection pool:', (err as Error).message);
    globalForDb.mariaDbPool = null;
  }

  return globalForDb.mariaDbPool;
}

/**
 * Returns true only when executing inside the automated Vitest runner.
 */
export function isVitestRuntime(): boolean {
  return process.env.NODE_ENV === 'test' && process.env.VITEST === 'true';
}

/**
 * Enforces fail-loud database persistence outside automated unit tests.
 * Repositories may only fall back to ephemeral memory inside Vitest.
 */
export function assertMariaDbOrTest(pool: mysql.Pool | null, repositoryName: string): void {
  if (pool) {
    return;
  }
  if (!isVitestRuntime()) {
    throw new Error(
      `[Database Error] MariaDB pool unavailable outside test runner (${repositoryName})`
    );
  }
}

/**
 * Live health check verifying database responsiveness and connection latency.
 */
export async function checkMariaDbHealth(): Promise<{
  isHealthy: boolean;
  latencyMs: number;
  message: string;
}> {
  const pool = getMariaDbPool();
  if (!pool) {
    return {
      isHealthy: false,
      latencyMs: 0,
      message: 'MariaDB connection is not configured in environment',
    };
  }

  const start = Date.now();
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT 1 AS ok');
    const latencyMs = Date.now() - start;
    const isOk = Array.isArray(rows) && rows.length > 0 && rows[0].ok === 1;

    return {
      isHealthy: isOk,
      latencyMs,
      message: isOk ? 'MariaDB connection healthy' : 'Unexpected health query result',
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    return {
      isHealthy: false,
      latencyMs,
      message: `MariaDB Health Check Error: ${(err as Error).message}`,
    };
  }
}

export type SqlParam = string | number | boolean | Date | Buffer | null;

/**
 * Parameterized SQL execution helper with Fail Loud logging.
 */
export async function executeQuery<T extends RowDataPacket[] | ResultSetHeader>(
  sql: string,
  params: SqlParam[] = []
): Promise<T> {
  const pool = getMariaDbPool();
  if (!pool) {
    throw new Error('Database Error: MariaDB pool is not available. Please verify DATABASE_URL.');
  }

  try {
    const [result] = await pool.execute<T>(sql, params as (string | number | boolean | Date | Buffer | null)[]);
    return result;
  } catch (err) {
    console.error(`[MariaDB Query Error] SQL: ${sql} | Params: ${JSON.stringify(params)}`);
    throw new Error(`MariaDB Execution Error: ${(err as Error).message}`);
  }
}
