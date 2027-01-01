import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { NOTIFICATION_CONFIG } from '@/config/notifications';
import { getApiStaffSession } from '@/lib/auth/guards';
import { inAppFeedService } from '@/modules/notifications/application/in-app-feed.service';

export const dynamic = 'force-dynamic';

const LimitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(NOTIFICATION_CONFIG.feed.maxPageSize);

const PatchNotificationSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('markAsRead'),
    notificationId: z.string().min(1),
  }),
  z.object({
    action: z.literal('markAllAsRead'),
  }),
  z.object({
    action: z.literal('dismiss'),
    notificationId: z.string().min(1),
  }),
]);

function resolveStaffRecipientId(staff: { userId: string; email: string }): string {
  return staff.userId || staff.email || 'admin';
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authResult = await getApiStaffSession();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { searchParams } = new URL(request.url);
  const authenticatedUserId = resolveStaffRecipientId(authResult.staff);
  const requestedUserId = searchParams.get('userId')?.trim();

  if (requestedUserId && requestedUserId !== authenticatedUserId) {
    return NextResponse.json(
      { error: 'Forbidden: cannot access another user notifications' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const rawLimit = searchParams.get('limit');
  let limit: number = NOTIFICATION_CONFIG.feed.defaultPageSize;
  if (rawLimit !== null) {
    const parsedLimit = LimitSchema.safeParse(rawLimit);
    if (!parsedLimit.success) {
      return NextResponse.json(
        { error: `Invalid limit parameter (must be integer 1..${NOTIFICATION_CONFIG.feed.maxPageSize})` },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    limit = parsedLimit.data;
  }

  const unreadOnly = searchParams.get('unreadOnly') === 'true';

  try {
    const feed = await inAppFeedService.getFeed(authenticatedUserId, { unreadOnly, limit });
    return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[GET /api/notifications] Failed to load notification feed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load notifications' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const authResult = await getApiStaffSession();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const rawBody: unknown = await request.json();
    const parsed = PatchNotificationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid action or parameters' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const userId = resolveStaffRecipientId(authResult.staff);
    const body = parsed.data;

    if (body.action === 'markAsRead') {
      await inAppFeedService.markAsRead(body.notificationId, userId);
      return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (body.action === 'markAllAsRead') {
      const count = await inAppFeedService.markAllAsRead(userId);
      return NextResponse.json(
        { success: true, count },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    await inAppFeedService.dismiss(body.notificationId, userId);
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[PATCH /api/notifications] Failed to update notification:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update notification' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
