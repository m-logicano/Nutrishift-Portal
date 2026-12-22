import { NextResponse } from 'next/server';
import { requirePermission, UnauthorizedError } from '@/modules/auth/application/permission-engine';
import { listSecurityAuditLogs } from '@/modules/auth/application/security-audit.service';

export const dynamic = 'force-dynamic';

/**
 * Returns live security & RBAC audit log entries for authorized admins.
 */
export async function GET(): Promise<NextResponse> {
  try {
    await requirePermission('admin:settings:audit_logs');
    const logs = await listSecurityAuditLogs();
    return NextResponse.json({ logs });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'فشل في تحميل سجل العمليات';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
