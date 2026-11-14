import { decryptCredentials } from '@/lib/crypto/vault';
import { ERPNEXT_CONFIG } from '@/config/erpnext';
import { getRequiredDefaultTenantId, getRequiredEnvValue } from '@/config/communications';
import {
  type ITenantRepository,
  type ITenantResolverService,
  type TenantContext,
} from '../domain/contracts/tenant-resolver.contract';
import { tenantRepository } from '../infrastructure/tenant.repo';

export class TenantResolverService implements ITenantResolverService {
  constructor(private readonly repo: ITenantRepository = tenantRepository) {}

  private decryptSecret(envelope: string, tenantId: string): string {
    const decrypted = decryptCredentials<Record<string, unknown> | string>(envelope, tenantId);
    if (typeof decrypted === 'string') return decrypted;
    if (typeof decrypted?.apiKey === 'string') return decrypted.apiKey;
    if (typeof decrypted?.apiSecret === 'string') return decrypted.apiSecret;
    if (typeof decrypted?.value === 'string') return decrypted.value;
    return String(decrypted);
  }

  async resolveContext(tenantId: string): Promise<TenantContext> {
    if (!tenantId || typeof tenantId !== 'string' || !tenantId.trim()) {
      throw new Error('Tenant Resolution Error: tenantId is required.');
    }

    const cleanId = tenantId.trim();
    const tenant = await this.repo.findById(cleanId);

    if (!tenant) {
      throw new Error(`Tenant Resolution Error: Tenant "${cleanId}" not found.`);
    }

    if (!tenant.isActive) {
      throw new Error(`Tenant Resolution Error: Tenant "${cleanId}" is deactivated.`);
    }

    if (tenant.backendStrategy === 'database_per_tenant') {
      if (!tenant.erpnextSiteUrl) {
        throw new Error(
          `Tenant Resolution Error: Dedicated tenant "${cleanId}" lacks required erpnextSiteUrl.`
        );
      }

      if (!tenant.erpnextApiKeyEncrypted || !tenant.erpnextApiSecretEncrypted) {
        throw new Error(
          `Tenant Resolution Error: Dedicated tenant "${cleanId}" lacks required encrypted ERPNext credentials.`
        );
      }

      return {
        tenantId: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        companyName: tenant.erpnextCompanyName || tenant.name,
        strategy: 'database_per_tenant',
        erpnextBaseUrl: tenant.erpnextSiteUrl.replace(/\/$/, ''),
        erpnextApiKey: this.decryptSecret(tenant.erpnextApiKeyEncrypted, tenant.id),
        erpnextApiSecret: this.decryptSecret(tenant.erpnextApiSecretEncrypted, tenant.id),
      };
    }

    const defaultUrl = getRequiredEnvValue('ERPNEXT_URL', 'Tenant Resolution Error').replace(/\/$/, '');

    // single_db_company strategy
    let apiKey = process.env.ERPNEXT_ADMIN_API_KEY;
    let apiSecret = process.env.ERPNEXT_ADMIN_API_SECRET;

    if (tenant.erpnextApiKeyEncrypted) {
      apiKey = this.decryptSecret(tenant.erpnextApiKeyEncrypted, tenant.id);
    }
    if (tenant.erpnextApiSecretEncrypted) {
      apiSecret = this.decryptSecret(tenant.erpnextApiSecretEncrypted, tenant.id);
    }

    return {
      tenantId: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      companyName: tenant.erpnextCompanyName || ERPNEXT_CONFIG.defaultCompany,
      strategy: 'single_db_company',
      erpnextBaseUrl: defaultUrl,
      erpnextApiKey: apiKey,
      erpnextApiSecret: apiSecret,
    };
  }

  async resolveFromRequest(headers: Headers): Promise<TenantContext> {
    // 1. Check custom header
    const headerTenantId = headers.get('x-tenant-id');
    if (headerTenantId) {
      return this.resolveContext(headerTenantId);
    }

    // 2. Check host header for subdomain
    const host = headers.get('host') || '';
    const parts = host.split('.');
    if (parts.length > 2 && parts[0] && parts[0] !== 'www') {
      const subdomain = parts[0].toLowerCase();
      const matched = await this.repo.findBySlug(subdomain);
      if (matched) {
        return this.resolveContext(matched.id);
      }
    }

    // 3. Explicit default portal tenant resolved strictly from environment
    const defaultTenantId = getRequiredDefaultTenantId();
    return this.resolveContext(defaultTenantId);
  }
}

export const tenantResolverService = new TenantResolverService();
