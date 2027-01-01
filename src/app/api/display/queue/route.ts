import { NextRequest, NextResponse } from 'next/server';
import { getLiveTvQueueData } from '@/lib/queue-display/tv-queue.service';

export const dynamic = 'force-dynamic';

/**
 * Public read-only HTTP GET Route Handler for the waiting-room TV queue display.
 * Matches the access model of `/display/queue` while eliminating Server Action polling (Rule 15).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const clinicParam = request.nextUrl.searchParams.get('clinic')?.trim();
    const clinicId = clinicParam && clinicParam.length > 0 ? clinicParam : undefined;
    const state = await getLiveTvQueueData(clinicId);
    return NextResponse.json(state, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[GET /api/display/queue] Failed to load live queue data:', err);
    const message = err instanceof Error ? err.message : 'Failed to load live queue data';
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
