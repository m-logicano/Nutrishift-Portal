import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const checks: {
    status: 'healthy' | 'degraded';
    timestamp: string;
    services: {
      redis: { status: 'up' | 'down'; latencyMs?: number; error?: string };
      erpnext: { status: 'up' | 'down'; latencyMs?: number; error?: string };
      worker: { status: 'up' | 'down' | 'stale'; lastHeartbeat?: string; error?: string };
    };
  } = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      redis: { status: 'down' },
      erpnext: { status: 'down' },
      worker: { status: 'down' },
    },
  };

  // 1. Check Redis Connectivity
  const redisStart = Date.now();
  try {
    const pingRes = await redis.ping();
    if (pingRes === 'PONG') {
      checks.services.redis = {
        status: 'up',
        latencyMs: Date.now() - redisStart,
      };
    }
  } catch (err: unknown) {
    checks.status = 'degraded';
    checks.services.redis = {
      status: 'down',
      error: err instanceof Error ? err.message : String(err),
    };
  }

  // 2. Check ERPNext REST Gateway Connectivity
  const erpStart = Date.now();
  try {
    const erpUrl = process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
    const res = await fetch(`${erpUrl}/api/method/frappe.ping`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });

    if (res.ok) {
      checks.services.erpnext = {
        status: 'up',
        latencyMs: Date.now() - erpStart,
      };
    } else {
      checks.status = 'degraded';
      checks.services.erpnext = {
        status: 'down',
        error: `HTTP ${res.status}`,
      };
    }
  } catch (err: unknown) {
    checks.status = 'degraded';
    checks.services.erpnext = {
      status: 'down',
      error: err instanceof Error ? err.message : String(err),
    };
  }

  // 3. Check BullMQ Worker Liveness via Redis Heartbeat
  try {
    const heartbeat = await redis.get('worker:heartbeat');
    if (heartbeat) {
      const lastBeatTime = new Date(heartbeat).getTime();
      const stalenessMs = Date.now() - lastBeatTime;
      if (stalenessMs < 120_000) {
        checks.services.worker = {
          status: 'up',
          lastHeartbeat: heartbeat,
        };
      } else {
        checks.status = 'degraded';
        checks.services.worker = {
          status: 'stale',
          lastHeartbeat: heartbeat,
          error: `Heartbeat is stale (${Math.round(stalenessMs / 1000)}s ago)`,
        };
      }
    } else {
      checks.status = 'degraded';
      checks.services.worker = {
        status: 'down',
        error: 'No active worker heartbeat found in Redis',
      };
    }
  } catch (err: unknown) {
    checks.services.worker = {
      status: 'down',
      error: err instanceof Error ? err.message : String(err),
    };
  }

  const httpStatus = checks.status === 'healthy' ? 200 : 503;
  return NextResponse.json(checks, { status: httpStatus });
}
