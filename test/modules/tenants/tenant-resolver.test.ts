import { describe, it, expect, beforeEach } from 'vitest';
import { TenantRepository } from '@/modules/tenants/infrastructure/tenant.repo';
import { TenantResolverService } from '@/modules/tenants/application/tenant-resolver.service';
import { encryptCredentials } from '@/lib/crypto/vault';

describe('TenantResolverService & TenantRepository', () => {
  const masterKeyHex = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  let repo: TenantRepository;
  let service: TenantResolverService;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = masterKeyHex;
    process.env.ERPNEXT_URL = 'https://erpn.nutri-shift.com';
    repo = new TenantRepository();
    repo.clearInMemory();
    service = new TenantResolverService(repo);
  });

  it('should successfully resolve single_db_company tenant context', async () => {
    await repo.saveTenant({
      id: 'nutrishift',
      name: 'Nutrishift Clinic',
      slug: 'nutrishift',
      isActive: true,
      backendStrategy: 'single_db_company',
      erpnextCompanyName: 'Nutrishift LLC',
    });

    const context = await service.resolveContext('nutrishift');

    expect(context.tenantId).toBe('nutrishift');
    expect(context.name).toBe('Nutrishift Clinic');
    expect(context.slug).toBe('nutrishift');
    expect(context.companyName).toBe('Nutrishift LLC');
    expect(context.strategy).toBe('single_db_company');
    expect(context.erpnextBaseUrl).toBe('https://erpn.nutri-shift.com');
  });

  it('should successfully resolve database_per_tenant with decrypted credentials', async () => {
    const tenantId = 'enterprise_partner';
    const rawApiKey = 'partner_api_key_123';
    const rawApiSecret = 'partner_secret_xyz';

    const encKey = encryptCredentials({ apiKey: rawApiKey }, tenantId);
    const encSecret = encryptCredentials({ apiSecret: rawApiSecret }, tenantId);

    await repo.saveTenant({
      id: tenantId,
      name: 'Enterprise Partner Clinic',
      slug: 'enterprise',
      isActive: true,
      backendStrategy: 'database_per_tenant',
      erpnextCompanyName: 'Partner Medical Group',
      erpnextSiteUrl: 'https://partner.frappe.cloud',
      erpnextApiKeyEncrypted: encKey,
      erpnextApiSecretEncrypted: encSecret,
    });

    const context = await service.resolveContext(tenantId);

    expect(context.tenantId).toBe(tenantId);
    expect(context.strategy).toBe('database_per_tenant');
    expect(context.erpnextBaseUrl).toBe('https://partner.frappe.cloud');
    expect(context.erpnextApiKey).toBe(rawApiKey);
    expect(context.erpnextApiSecret).toBe(rawApiSecret);
    expect(context.companyName).toBe('Partner Medical Group');
  });

  it('should fail loud when tenant is deactivated', async () => {
    await repo.saveTenant({
      id: 'suspended_clinic',
      name: 'Suspended Clinic',
      slug: 'suspended',
      isActive: false,
      backendStrategy: 'single_db_company',
    });

    await expect(service.resolveContext('suspended_clinic')).rejects.toThrow(
      'Tenant Resolution Error: Tenant "suspended_clinic" is deactivated.'
    );
  });

  it('should fail loud when tenant is not found', async () => {
    await expect(service.resolveContext('non_existent')).rejects.toThrow(
      'Tenant Resolution Error: Tenant "non_existent" not found.'
    );
  });

  it('should fail loud when database_per_tenant is missing site url or credentials', async () => {
    await repo.saveTenant({
      id: 'broken_dedicated',
      name: 'Broken Dedicated',
      slug: 'broken',
      isActive: true,
      backendStrategy: 'database_per_tenant',
      erpnextSiteUrl: undefined,
    });

    await expect(service.resolveContext('broken_dedicated')).rejects.toThrow(
      'Dedicated tenant "broken_dedicated" lacks required erpnextSiteUrl.'
    );
  });

  it('should resolve tenant context from Request headers (x-tenant-id)', async () => {
    await repo.saveTenant({
      id: 'custom_header_tenant',
      name: 'Custom Header Clinic',
      slug: 'header-tenant',
      isActive: true,
      backendStrategy: 'single_db_company',
      erpnextCompanyName: 'Header Clinic LLC',
    });

    const headers = new Headers();
    headers.set('x-tenant-id', 'custom_header_tenant');

    const context = await service.resolveFromRequest(headers);
    expect(context.tenantId).toBe('custom_header_tenant');
    expect(context.companyName).toBe('Header Clinic LLC');
  });

  it('should resolve tenant context from subdomain host', async () => {
    await repo.saveTenant({
      id: 'cairo_tenant',
      name: 'Cairo Clinic',
      slug: 'cairo',
      isActive: true,
      backendStrategy: 'single_db_company',
      erpnextCompanyName: 'Cairo Health LLC',
    });

    const headers = new Headers();
    headers.set('host', 'cairo.nutrishift.com');

    const context = await service.resolveFromRequest(headers);
    expect(context.tenantId).toBe('cairo_tenant');
    expect(context.companyName).toBe('Cairo Health LLC');
  });
});
