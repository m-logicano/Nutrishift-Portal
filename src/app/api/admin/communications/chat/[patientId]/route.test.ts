import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  getApiStaffSessionMock,
  requirePermissionMock,
  getConversationThreadMock,
} = vi.hoisted(() => ({
  getApiStaffSessionMock: vi.fn(),
  requirePermissionMock: vi.fn(),
  getConversationThreadMock: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  getApiStaffSession: getApiStaffSessionMock,
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: requirePermissionMock,
}));

vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: () => 'nutrishift',
}));

vi.mock('@/modules/communications/application/chat-thread.service', () => ({
  getConversationThread: getConversationThreadMock,
}));

import { GET } from './route';

describe('GET /api/admin/communications/chat/[patientId]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getApiStaffSessionMock.mockResolvedValue({
      ok: true,
      staff: { userId: 'staff_1', email: 'doc@nutri-shift.com', staffRole: 'doctor' },
    });
    requirePermissionMock.mockResolvedValue(undefined);
  });

  it('returns chronological thread messages for authorized staff', async () => {
    const mockMessages = [
      { id: 'm1', body: 'Hello', direction: 'outbound' },
      { id: 'm2', body: 'Hi doc', direction: 'inbound' },
    ];
    getConversationThreadMock.mockResolvedValue(mockMessages);

    const req = new NextRequest('http://localhost/api/admin/communications/chat/PAT-001');
    const res = await GET(req, { params: Promise.resolve({ patientId: 'PAT-001' }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(getApiStaffSessionMock).toHaveBeenCalledTimes(1);
    expect(requirePermissionMock).toHaveBeenCalledWith('clinical:communications:read');
    expect(getConversationThreadMock).toHaveBeenCalledWith('nutrishift', 'PAT-001');
    expect(json).toEqual({ ok: true, messages: mockMessages });
  });

  it('returns 401 when unauthenticated', async () => {
    getApiStaffSessionMock.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Unauthorized: staff session required',
    });

    const req = new NextRequest('http://localhost/api/admin/communications/chat/PAT-001');
    const res = await GET(req, { params: Promise.resolve({ patientId: 'PAT-001' }) });
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.ok).toBe(false);
    expect(getConversationThreadMock).not.toHaveBeenCalled();
  });

  it('returns 403 when staff lacks clinical:communications:read permission', async () => {
    requirePermissionMock.mockRejectedValue(new Error('Forbidden: missing permission'));

    const req = new NextRequest('http://localhost/api/admin/communications/chat/PAT-001');
    const res = await GET(req, { params: Promise.resolve({ patientId: 'PAT-001' }) });
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.ok).toBe(false);
    expect(getConversationThreadMock).not.toHaveBeenCalled();
  });

  it('returns 400 when patientId is empty after trimming', async () => {
    const req = new NextRequest('http://localhost/api/admin/communications/chat/%20');
    const res = await GET(req, { params: Promise.resolve({ patientId: '   ' }) });
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.ok).toBe(false);
    expect(getConversationThreadMock).not.toHaveBeenCalled();
  });
});
