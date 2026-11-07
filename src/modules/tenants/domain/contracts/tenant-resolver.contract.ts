/**
 * Contract: Tenant Repository & Context Resolver
 * 
 * Centralized service to resolve tenant context and ERPNext connection parameters
 * based on the active session tenant ID, completely decoupling the application layer
 * from ERPNext hosting topology (Single DB vs Dedicated Multi-Site DB).
 * 
 * File: src/modules/tenants/domain/contracts/tenant-resolver.contract.ts
 */

export type BackendStrategy = 'single_db_company' | 'database_per_tenant';

export interface PortalTenantDTO {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  backendStrategy: BackendStrategy;
  erpnextCompanyName?: string | null;
  erpnextSiteUrl?: string | null;
  erpnextApiKeyEncrypted?: string | null;
  erpnextApiSecretEncrypted?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface TenantContext {
  tenantId: string;
  name: string;
  slug: string;
  companyName: string;
  strategy: BackendStrategy;
  erpnextBaseUrl: string;
  erpnextApiKey?: string;
  erpnextApiSecret?: string;
}

export interface SaveTenantInput {
  id: string;
  name: string;
  slug: string;
  isActive?: boolean;
  backendStrategy: BackendStrategy;
  erpnextCompanyName?: string | null;
  erpnextSiteUrl?: string | null;
  erpnextApiKeyEncrypted?: string | null;
  erpnextApiSecretEncrypted?: string | null;
}

export interface ITenantRepository {
  findById(id: string): Promise<PortalTenantDTO | null>;
  findBySlug(slug: string): Promise<PortalTenantDTO | null>;
  listActive(): Promise<PortalTenantDTO[]>;
  saveTenant(tenant: SaveTenantInput): Promise<PortalTenantDTO>;
  clearInMemory?(): void;
}

export interface ITenantResolverService {
  /**
   * Resolves the full TenantContext including decrypted ERPNext credentials
   * and base URLs. Throws immediately if tenant not found or inactive.
   */
  resolveContext(tenantId: string): Promise<TenantContext>;

  /**
   * Fast resolution from Next.js request headers / cookies / subdomains
   */
  resolveFromRequest(headers: Headers): Promise<TenantContext>;
}
