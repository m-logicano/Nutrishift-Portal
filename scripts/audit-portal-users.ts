import { auditPortalUsers } from '@/modules/auth/application/portal-users-audit.service';

/**
 * Read-only audit (default) and opt-in remediation CLI for leaked ERPNext Customer Website Users.
 * Usage:
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/audit-portal-users.ts
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/audit-portal-users.ts --apply
 */
async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const apply = args.has('--apply');

  const report = await auditPortalUsers({ apply });
  console.log(JSON.stringify(report, null, 2));

  if (report.customerRoleHasDeskAccess) {
    console.warn(
      '[audit-portal-users] WARNING: ERPNext Role "Customer" has desk_access=1. Set desk_access=0 in ERPNext Role settings.'
    );
  }
  if (report.patientRoleHasDeskAccess) {
    console.warn(
      '[audit-portal-users] WARNING: ERPNext Role "Patient" has desk_access=1. Set desk_access=0 in ERPNext Role settings and Portal Settings.default_role="Customer".'
    );
  }
}

main().catch((err: unknown) => {
  console.error('[audit-portal-users] Fatal error:', err);
  process.exit(1);
});
