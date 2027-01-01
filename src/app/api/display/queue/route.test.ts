import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { getLiveTvQueueDataMock } = vi.hoisted(() => ({
  getLiveTvQueueDataMock: vi.fn(),
}));

vi.mock('@/lib/queue-display/tv-queue.service', () => ({
  getLiveTvQueueData: getLiveTvQueueDataMock,
}));

import { GET } from './route';

describe('GET /api/display/queue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns live queue data with no-store header without clinic query', async () => {
    const payload = { clinicId: 'all', nowServing: null };
    getLiveTvQueueDataMock.mockResolvedValue(payload);

    const req = new NextRequest('http://localhost/api/display/queue');
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(getLiveTvQueueDataMock).toHaveBeenCalledWith(undefined);
    expect(json).toEqual(payload);
  });

  it('passes trimmed clinic query param through to service', async () => {
    getLiveTvQueueDataMock.mockResolvedValue({ clinicId: 'PRAC-1' });

    const req = new NextRequest('http://localhost/api/display/queue?clinic=%20PRAC-1%20');
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(getLiveTvQueueDataMock).toHaveBeenCalledWith('PRAC-1');
  });

  it('returns 500 JSON when service throws', async () => {
    getLiveTvQueueDataMock.mockRejectedValue(new Error('ERPNext unreachable'));

    const req = new NextRequest('http://localhost/api/display/queue');
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json).toEqual({ error: 'ERPNext unreachable' });
  });
});
