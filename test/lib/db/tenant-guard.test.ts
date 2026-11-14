import { describe, it, expect } from 'vitest';
import { requireTenantId } from '@/lib/db/tenant-guard';

describe('requireTenantId', () => {
  it('returns trimmed tenantId when valid string is provided', () => {
    expect(requireTenantId('tenant-123', 'testContext')).toBe('tenant-123');
    expect(requireTenantId('  tenant-abc  ', 'testContext')).toBe('tenant-abc');
  });

  it('throws descriptive error when tenantId is null or undefined', () => {
    expect(() => requireTenantId(null, 'Repo.find')).toThrow(
      '[TenantGuard Security Violation] Mandatory tenantId is missing or empty in "Repo.find"'
    );
    expect(() => requireTenantId(undefined, 'Repo.find')).toThrow(
      '[TenantGuard Security Violation] Mandatory tenantId is missing or empty in "Repo.find"'
    );
  });

  it('throws descriptive error when tenantId is empty string or only whitespace', () => {
    expect(() => requireTenantId('', 'Repo.query')).toThrow(
      '[TenantGuard Security Violation] Mandatory tenantId is missing or empty in "Repo.query"'
    );
    expect(() => requireTenantId('   ', 'Repo.query')).toThrow(
      '[TenantGuard Security Violation] Mandatory tenantId is missing or empty in "Repo.query"'
    );
  });
});
