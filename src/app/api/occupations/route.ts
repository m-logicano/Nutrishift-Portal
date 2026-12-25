import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { resolveOccupationActor } from '@/modules/occupations/application/occupation-auth';
import {
  listOccupations,
  OccupationSearchValidationError,
} from '@/modules/occupations/application/occupation.service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * HTTP GET handler for dynamic tenant-scoped Occupations lookup.
 * Returns JSON 401/400/500 instead of Next.js HTML redirects (Rule 15).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const authResult = await resolveOccupationActor();
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.reason === 'revoked' ? 'Account disabled' : 'Authentication required' },
        { status: 401 }
      );
    }

    const tenantId = getRequiredDefaultTenantId();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') ?? undefined;

    const items = await listOccupations(tenantId, search);
    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err: unknown) {
    if (err instanceof OccupationSearchValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('[GET /api/occupations] Failed to load occupations catalog:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load occupations catalog' },
      { status: 500 }
    );
  }
}
