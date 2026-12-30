import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getConversationThread } from '@/modules/communications/application/chat-thread.service';

export const dynamic = 'force-dynamic';

/**
 * Authenticated HTTP GET Route Handler for loading a patient's direct chat thread.
 * Replaces client-side `useEffect` Server Action invocation (Rule #15).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ patientId: string }> }
): Promise<NextResponse> {
  try {
    await requireStaff();
    await requirePermission('clinical:communications:read');
    const tenantId = getRequiredDefaultTenantId();
    const { patientId } = await context.params;
    const cleanId = decodeURIComponent(patientId).trim();
    if (!cleanId) {
      return NextResponse.json({ ok: false, error: 'Missing patientId' }, { status: 400 });
    }

    const messages = await getConversationThread(tenantId, cleanId);
    return NextResponse.json({ ok: true, messages });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load chat thread';
    const status = message.toLowerCase().includes('unauthorized')
      ? 401
      : message.toLowerCase().includes('forbidden')
        ? 403
        : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
