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
  let maxDurationTimer: NodeJS.Timeout | null = null;
  let unsubscribe: (() => void) | null = null;

  const cleanup = () => {
    if (isCleanedUp) return;
    isCleanedUp = true;

    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
    if (maxDurationTimer) {
      clearTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const stream = new ReadableStream({
    async start(controller) {
      // 1. Send initial connected payload with current unread count.
      //    The `retry:` directive tells the browser how long to wait before
      //    auto-reconnecting if the stream drops — using the canonical config
      //    value prevents an instant-reconnect storm (Error Case #009).
      try {
        const feed = await inAppFeedService.getFeed(userId);
        const initialPayload = [
          `retry: ${NOTIFICATION_CONFIG.sse.reconnectIntervalMs}`,
          `event: connected`,
          `data: ${JSON.stringify({ status: 'ready', unreadCount: feed.unreadCount })}`,
          '',
          '',
        ].join('\n');
        controller.enqueue(encoder.encode(initialPayload));
      } catch {
        // Continue stream even if initial feed fetch is empty; still send retry hint
        const fallbackPayload = [
          `retry: ${NOTIFICATION_CONFIG.sse.reconnectIntervalMs}`,
          `event: connected`,
          `data: ${JSON.stringify({ status: 'ready', unreadCount: 0 })}`,
          '',
          '',
        ].join('\n');
        controller.enqueue(encoder.encode(fallbackPayload));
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

      // 3. Heartbeat keep-alive timer.
      //    Re-send `retry:` on every heartbeat so browsers reset their
      //    reconnect backoff timer and always honour the canonical delay.
      heartbeatInterval = setInterval(() => {
        try {
          const heartbeatPayload = [
            `retry: ${NOTIFICATION_CONFIG.sse.reconnectIntervalMs}`,
            `event: HEARTBEAT`,
            `data: ${JSON.stringify({ timestamp: Date.now() })}`,
            '',
            '',
          ].join('\n');
          controller.enqueue(encoder.encode(heartbeatPayload));
        } catch {
          cleanup();
        }
      }, NOTIFICATION_CONFIG.sse.keepAliveIntervalMs);

      // 4. Close gracefully before Vercel's hard function timeout; browser reconnects via retry: directive
      maxDurationTimer = setTimeout(() => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }, NOTIFICATION_CONFIG.sse.maxStreamDurationMs);

      // 5. Cleanup on HTTP request abort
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
