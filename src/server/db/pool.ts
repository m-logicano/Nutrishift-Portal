import mysql, { type Pool, type PoolOptions, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import { DATABASE_CONFIG } from '@/config/database';

const globalForDb = globalThis as unknown as {
  mariaDbPool: Pool | null | undefined;
};

function resolveSslOptions(urlParams?: URLSearchParams): PoolOptions['ssl'] | undefined {
  const sslEnv = process.env.MARIADB_SSL || process.env.MYSQL_SSL;
  if (sslEnv === 'false') {
    return undefined;
  }

  const requestedByEnv = sslEnv === 'true';
  const requestedByUrl =
    urlParams?.get('ssl') === 'true' || urlParams?.get('ssl-mode')?.toUpperCase() === 'REQUIRED';

  if (!requestedByEnv && !requestedByUrl) {
    return undefined;
  }

  return {
    rejectUnauthorized: process.env.MARIADB_SSL_REJECT_UNAUTHORIZED === 'true',
  };
}

/**
 * Resolves MariaDB connect timeout from MARIADB_CONNECT_TIMEOUT_MS or runtime defaults.
 * Fails loudly when MARIADB_CONNECT_TIMEOUT_MS is non-numeric or out of safe bounds.
 */
export function resolveConnectTimeoutMs(): number {
  const raw = process.env.MARIADB_CONNECT_TIMEOUT_MS?.trim();
  if (raw) {
    if (!/^\d+$/.test(raw)) {
      throw new Error(
        `[Database Config Error] MARIADB_CONNECT_TIMEOUT_MS must be an integer between ${DATABASE_CONFIG.minConnectTimeoutMs} and ${DATABASE_CONFIG.maxConnectTimeoutMs} (got "${raw}")`
      );
    }
    const parsed = Number.parseInt(raw, 10);
    if (
      parsed < DATABASE_CONFIG.minConnectTimeoutMs ||
      parsed > DATABASE_CONFIG.maxConnectTimeoutMs
    ) {
      throw new Error(
        `[Database Config Error] MARIADB_CONNECT_TIMEOUT_MS must be between ${DATABASE_CONFIG.minConnectTimeoutMs} and ${DATABASE_CONFIG.maxConnectTimeoutMs} (got ${parsed})`
      );
    }
    return parsed;
  }

  return process.env.VERCEL === '1'
    ? DATABASE_CONFIG.serverlessConnectTimeoutMs
    : DATABASE_CONFIG.localConnectTimeoutMs;
}

function buildSharedPoolDefaults(): Omit<PoolOptions, 'host' | 'port' | 'user' | 'password' | 'database'> {
  return {
    waitForConnections: true,
    connectionLimit:
      process.env.VERCEL === '1'
        ? DATABASE_CONFIG.serverlessConnectionLimit
        : DATABASE_CONFIG.localConnectionLimit,
    queueLimit: 0,
    connectTimeout: resolveConnectTimeoutMs(),
    enableKeepAlive: true,
    keepAliveInitialDelay: DATABASE_CONFIG.keepAliveInitialDelayMs,
    timezone: DATABASE_CONFIG.defaultTimezoneOffset,
    charset: DATABASE_CONFIG.defaultCharset,
  };
}

/**
 * Parses connection parameters from DATABASE_URL or individual environment variables.
 */
export function buildPoolConfig(): PoolOptions | null {
  const dbUrl = process.env.DATABASE_URL || process.env.MARIADB_URL;
  const shared = buildSharedPoolDefaults();

  if (dbUrl) {
    try {
      const parsed = new URL(dbUrl);
      const ssl = resolveSslOptions(parsed.searchParams);
      return {
        ...shared,
        host: parsed.hostname,
        port: parseInt(parsed.port || String(DATABASE_CONFIG.defaultPort), 10),
        user: decodeURIComponent(parsed.username || DATABASE_CONFIG.defaultUser),
        password: decodeURIComponent(parsed.password || ''),
        database: parsed.pathname.replace(/^\//, ''),
        ...(ssl ? { ssl } : {}),
      };
    } catch {
      // Fall through to individual variables
    }
  }

  if (process.env.MARIADB_HOST || process.env.MYSQL_HOST) {
    const ssl = resolveSslOptions();
    return {
      ...shared,
      host: process.env.MARIADB_HOST || process.env.MYSQL_HOST || DATABASE_CONFIG.defaultHost,
      port: parseInt(
        process.env.MARIADB_PORT || process.env.MYSQL_PORT || String(DATABASE_CONFIG.defaultPort),
        10
      ),
      user: process.env.MARIADB_USER || process.env.MYSQL_USER || DATABASE_CONFIG.defaultUser,
      password: process.env.MARIADB_PASSWORD || process.env.MYSQL_PASSWORD || '',
      database:
        process.env.MARIADB_DATABASE || process.env.MYSQL_DATABASE || DATABASE_CONFIG.defaultDatabase,
      ...(ssl ? { ssl } : {}),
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

  const config = buildPoolConfig();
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
