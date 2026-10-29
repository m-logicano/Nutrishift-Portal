import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guards';
import { getNotificationQueue, getPaymentProcessingQueue } from '@/lib/queue/client';

export const dynamic = 'force-dynamic';

/**
 * Admin Queue Monitoring API
 * Exposes live BullMQ metrics, job counts, active/failed tasks.
 * Strictly gated by requireRole('admin').
 */
export async function GET() {
  try {
    await requireRole('admin');

    const notificationQ = getNotificationQueue();
    const paymentQ = getPaymentProcessingQueue();

    const [notificationCounts, paymentCounts] = await Promise.all([
      notificationQ.getJobCounts('active', 'completed', 'failed', 'delayed', 'waiting', 'prioritized'),
      paymentQ.getJobCounts('active', 'completed', 'failed', 'delayed', 'waiting', 'prioritized'),
    ]);

    return NextResponse.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      queues: {
        notifications: {
          name: 'notifications',
          metrics: notificationCounts,
        },
        paymentProcessing: {
          name: 'payment-processing',
          metrics: paymentCounts,
        },
      },
    });
  } catch (err: unknown) {
    console.error('[Admin Queues Monitoring Error]:', err);
    return NextResponse.json(
      { error: 'Unauthorized: Admin privileges required to view queue metrics.' },
      { status: 403 }
    );
  }
}
