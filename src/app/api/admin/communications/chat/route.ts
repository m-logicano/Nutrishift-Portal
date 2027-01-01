import { NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { getApiStaffSession } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { listChatConversations } from '@/modules/communications/application/chat-thread.service';

export const dynamic = 'force-dynamic';

/**
 * Authenticated HTTP GET Route Handler returning bounded chat conversation summaries
 * for visibility-aware polling in DoctorPatientChatView.
 */
export async function GET(): Promise<NextResponse> {
  const authResult = await getApiStaffSession();
  if (!authResult.ok) {
    return NextResponse.json(
      { ok: false, error: authResult.error },
      { status: authResult.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await requirePermission('clinical:communications:read');
    const tenantId = getRequiredDefaultTenantId();
    const conversations = await listChatConversations(tenantId);
    return NextResponse.json(
      { ok: true, conversations },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load chat conversations';
    const status = message.toLowerCase().includes('forbidden') ? 403 : 500;
    console.error('[GET /api/admin/communications/chat] Error:', err);
    return NextResponse.json(
      { ok: false, error: message },
      { status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
