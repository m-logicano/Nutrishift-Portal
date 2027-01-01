import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  getApiStaffSessionMock,
  getFeedMock,
  markAsReadMock,
  markAllAsReadMock,
  dismissMock,
} = vi.hoisted(() => ({
  getApiStaffSessionMock: vi.fn(),
  getFeedMock: vi.fn(),
  markAsReadMock: vi.fn(),
  markAllAsReadMock: vi.fn(),
  dismissMock: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  getApiStaffSession: getApiStaffSessionMock,
}));

vi.mock('@/modules/notifications/application/in-app-feed.service', () => ({
  inAppFeedService: {
    getFeed: getFeedMock,
    markAsRead: markAsReadMock,
    markAllAsRead: markAllAsReadMock,
    dismiss: dismissMock,
  },
}));

import { GET, PATCH } from './route';

describe('/api/notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getApiStaffSessionMock.mockResolvedValue({
      ok: true,
      staff: { userId: 'staff_1', email: 'doc@nutri-shift.com', staffRole: 'doctor' },
    });
  });

  it('GET returns feed scoped to the authenticated staff user with no-store', async () => {
    getFeedMock.mockResolvedValue({ unreadCount: 2, notifications: [] });

    const req = new NextRequest('http://localhost/api/notifications?limit=15&unreadOnly=true');
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(getFeedMock).toHaveBeenCalledWith('staff_1', { unreadOnly: true, limit: 15 });
    expect(json).toEqual({ unreadCount: 2, notifications: [] });
  });

  it('GET rejects unauthenticated calls with 401 JSON', async () => {
    getApiStaffSessionMock.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Unauthorized: staff session required',
    });

    const req = new NextRequest('http://localhost/api/notifications');
    const res = await GET(req);

    expect(res.status).toBe(401);
    expect(getFeedMock).not.toHaveBeenCalled();
  });

  it('GET blocks IDOR when userId query param differs from session user', async () => {
    const req = new NextRequest('http://localhost/api/notifications?userId=other_user');
    const res = await GET(req);

    expect(res.status).toBe(403);
    expect(getFeedMock).not.toHaveBeenCalled();
  });

  it('GET rejects invalid or excessive limit values with 400', async () => {
    const reqTooLarge = new NextRequest('http://localhost/api/notifications?limit=9999');
    const resTooLarge = await GET(reqTooLarge);
    expect(resTooLarge.status).toBe(400);

    const reqNaN = new NextRequest('http://localhost/api/notifications?limit=abc');
    const resNaN = await GET(reqNaN);
    expect(resNaN.status).toBe(400);
  });

  it('PATCH scopes markAsRead, markAllAsRead, and dismiss to session user', async () => {
    markAsReadMock.mockResolvedValue(true);
    markAllAsReadMock.mockResolvedValue(3);
    dismissMock.mockResolvedValue(true);

    const req1 = new NextRequest('http://localhost/api/notifications', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'markAsRead', notificationId: 'n1', userId: 'spoofed' }),
    });
    expect((await PATCH(req1)).status).toBe(200);
    expect(markAsReadMock).toHaveBeenCalledWith('n1', 'staff_1');

    const req2 = new NextRequest('http://localhost/api/notifications', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'markAllAsRead' }),
    });
    expect((await PATCH(req2)).status).toBe(200);
    expect(markAllAsReadMock).toHaveBeenCalledWith('staff_1');

    const req3 = new NextRequest('http://localhost/api/notifications', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'dismiss', notificationId: 'n2' }),
    });
    expect((await PATCH(req3)).status).toBe(200);
    expect(dismissMock).toHaveBeenCalledWith('n2', 'staff_1');
  });
});
