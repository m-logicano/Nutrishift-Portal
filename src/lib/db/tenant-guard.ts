/**
 * Tenant Isolation Guard Utility.
 * Enforces mandatory tenant scoping in SQL queries across all repositories.
 * Fail Loud: Throws immediately if tenantId is missing, empty, or whitespace.
 */
export function requireTenantId(tenantId: string | null | undefined, context: string): string {
  if (!tenantId || tenantId.trim() === '') {
    throw new Error(
      `[TenantGuard Security Violation] Mandatory tenantId is missing or empty in "${context}". Cross-tenant query execution refused.`
    );
  }
  return tenantId.trim();
}
