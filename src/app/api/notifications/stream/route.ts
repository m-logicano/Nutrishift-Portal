import { NextRequest } from 'next/server';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import { inAppFeedService } from '@/modules/notifications/application/in-app-feed.service';
import { NOTIFICATION_CONFIG } from '@/config/notifications';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return new Response(JSON.stringify({ error: 'Missing userId parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  let isCleanedUp = false;
  let heartbeatInterval: NodeJS.Timeout | null = null;
  let unsubscribe: (() => void) | null = null;

  const cleanup = () => {
    if (isCleanedUp) return;
    isCleanedUp = true;

    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const stream = new ReadableStream({
    async start(controller) {
      // 1. Send initial connected payload with current unread count
      try {
        const feed = await inAppFeedService.getFeed(userId);
        const initialPayload = `event: connected\ndata: ${JSON.stringify({
          status: 'ready',
          unreadCount: feed.unreadCount,
        })}\n\n`;
        controller.enqueue(encoder.encode(initialPayload));
      } catch {
        // Continue stream even if initial feed fetch is empty
      }

      // 2. Subscribe to broker events
      unsubscribe = notificationSseBroker.subscribe(userId, (event) => {
        try {
          const sseMessage = `event: ${event.type}\ndata: ${JSON.stringify(
            'data' in event ? event.data : event
          )}\n\n`;
          controller.enqueue(encoder.encode(sseMessage));
        } catch {
          cleanup();
        }
      });

      // 3. Heartbeat keep-alive timer
      heartbeatInterval = setInterval(() => {
        try {
          controller.enqueue(
            encoder.encode(
              `event: HEARTBEAT\ndata: ${JSON.stringify({ timestamp: Date.now() })}\n\n`
            )
          );
        } catch {
          cleanup();
        }
      }, NOTIFICATION_CONFIG.sse.keepAliveIntervalMs);

      // 4. Cleanup on HTTP request abort
      request.signal.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      // Called when consumer cancels the stream (e.g. reader.cancel())
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // For Nginx reverse-proxy pass-through
    },
  });
}
