import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DATABASE_CONFIG } from '@/config/database';
import { buildPoolConfig } from './pool';

const originalEnv = { ...process.env };

describe('Database Pool Configuration', () => {
  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.DATABASE_URL;
    delete process.env.MARIADB_URL;
    delete process.env.MARIADB_HOST;
    delete process.env.MYSQL_HOST;
    delete process.env.MARIADB_SSL;
    delete process.env.MYSQL_SSL;
    delete process.env.MARIADB_SSL_REJECT_UNAUTHORIZED;
    delete process.env.VERCEL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('uses serverless connection limit and TLS options when MARIADB_SSL=true on Vercel', () => {
    process.env.VERCEL = '1';
    process.env.MARIADB_HOST = '83.171.249.94';
    process.env.MARIADB_PORT = '3306';
    process.env.MARIADB_USER = 'nutrishift-portal';
    process.env.MARIADB_PASSWORD = 'secret';
    process.env.MARIADB_DATABASE = 'nutrishift-portal';
    process.env.MARIADB_SSL = 'true';

    const config = buildPoolConfig();
    expect(config).not.toBeNull();
    expect(config?.connectionLimit).toBe(DATABASE_CONFIG.serverlessConnectionLimit);
    expect(config?.connectTimeout).toBe(DATABASE_CONFIG.connectTimeoutMs);
    expect(config?.ssl).toEqual({ rejectUnauthorized: false });
  });

  it('parses SSL requirement from DATABASE_URL query parameter', () => {
    process.env.DATABASE_URL = 'mysql://portal:secret@83.171.249.94:3306/nutrishift?ssl=true';
    const config = buildPoolConfig();

    expect(config?.host).toBe('83.171.249.94');
    expect(config?.database).toBe('nutrishift');
    expect(config?.ssl).toEqual({ rejectUnauthorized: false });
  });

  it('omits SSL and keeps local connection limit when unconfigured locally', () => {
    process.env.MARIADB_HOST = '127.0.0.1';
    const config = buildPoolConfig();

    expect(config?.connectionLimit).toBe(DATABASE_CONFIG.localConnectionLimit);
    expect(config?.ssl).toBeUndefined();
  });
});
