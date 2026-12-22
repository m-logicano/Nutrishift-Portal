import { auth } from '@/auth';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { tenantRepository } from '../infrastructure/tenant.repo';
import { tenantResolverService } from './tenant-resolver.service';

export interface AuthorizedTenantResolution {
  readonly tenantId: string;
  readonly source: 'session' | 'host_subdomain' | 'server_default';
}

function extractSessionTenantId(session: unknown): string | null {
  if (!session || typeof session !== 'object') return null;
  const user = (session as { user?: Record<string, unknown> }).user;
  if (!user || typeof user !== 'object') return null;
  const raw =
    (typeof user.tenant_id === 'string' && user.tenant_id.trim()) ||
    (typeof user.tenantId === 'string' && user.tenantId.trim()) ||
    null;
  return raw;
}

/**
 * Resolves the authoritative tenant ID without trusting arbitrary client `x-tenant-id` headers.
 * Priority: authenticated session tenant claim -> validated host subdomain -> configured server default.
 */
export async function resolveAuthorizedTenantId(
  requestHeaders?: Headers
): Promise<AuthorizedTenantResolution> {
  const session = await auth();
  const sessionTenantId = extractSessionTenantId(session);
  if (sessionTenantId) {
    const ctx = await tenantResolverService.resolveContext(sessionTenantId);
    return { tenantId: ctx.tenantId, source: 'session' };
  }

  const host = requestHeaders?.get('host') ?? '';
  const parts = host.split('.');
  if (parts.length > 2 && parts[0] && parts[0] !== 'www') {
    const matched = await tenantRepository.findBySlug(parts[0].toLowerCase());
    if (matched) {
      const ctx = await tenantResolverService.resolveContext(matched.id);
      return { tenantId: ctx.tenantId, source: 'host_subdomain' };
    }
  }

  const defaultTenantId = getRequiredDefaultTenantId();
  const ctx = await tenantResolverService.resolveContext(defaultTenantId);
  return { tenantId: ctx.tenantId, source: 'server_default' };
}
