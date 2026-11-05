import { NextRequest, NextResponse } from 'next/server';
import { inAppFeedService } from '@/modules/notifications/application/in-app-feed.service';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'Missing userId parameter' }, { status: 400 });
  }

  const unreadOnly = searchParams.get('unreadOnly') === 'true';
  const limit = parseInt(searchParams.get('limit') || '20', 10);

  const feed = await inAppFeedService.getFeed(userId, { unreadOnly, limit });
  return NextResponse.json(feed);
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      action: 'markAsRead' | 'markAllAsRead' | 'dismiss';
      notificationId?: string;
      userId: string;
    };

    if (!body.userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    if (body.action === 'markAsRead' && body.notificationId) {
      await inAppFeedService.markAsRead(body.notificationId, body.userId);
      return NextResponse.json({ success: true });
    }

    if (body.action === 'markAllAsRead') {
      const count = await inAppFeedService.markAllAsRead(body.userId);
      return NextResponse.json({ success: true, count });
    }

    if (body.action === 'dismiss' && body.notificationId) {
      await inAppFeedService.dismiss(body.notificationId, body.userId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action or parameters' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}
