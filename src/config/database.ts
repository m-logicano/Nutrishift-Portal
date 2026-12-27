/**
 * Centralized Database Connection Pool & SSL Configuration.
 * Strictly adheres to Principle II (No Hardcoded Values).
 */

export const DATABASE_CONFIG = {
  defaultPort: 3306,
  defaultHost: '127.0.0.1',
  defaultUser: 'root',
  defaultDatabase: 'nutrishift',
  localConnectionLimit: 15,
  serverlessConnectionLimit: 5,
  serverlessConnectTimeoutMs: 10_000,
  localConnectTimeoutMs: 20_000,
  minConnectTimeoutMs: 1_000,
  maxConnectTimeoutMs: 60_000,
  keepAliveInitialDelayMs: 10_000,
  defaultCharset: 'utf8mb4',
  defaultTimezoneOffset: '+02:00',
} as const;
