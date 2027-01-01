import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  getApiStaffSessionMock,
  requirePermissionMock,
  listChatConversationsMock,
} = vi.hoisted(() => ({
  getApiStaffSessionMock: vi.fn(),
  requirePermissionMock: vi.fn(),
  listChatConversationsMock: vi.fn(),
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
  listChatConversations: listChatConversationsMock,
}));

import { GET } from './route';

describe('GET /api/admin/communications/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getApiStaffSessionMock.mockResolvedValue({
      ok: true,
      staff: { userId: 'staff_1', email: 'doc@nutri-shift.com', staffRole: 'doctor' },
    });
    requirePermissionMock.mockResolvedValue(undefined);
  });

  it('returns bounded conversation summaries for authorized staff', async () => {
    const conversations = [{ patientId: 'PAT-001', lastMessage: 'Hi', unreadCount: 1 }];
    listChatConversationsMock.mockResolvedValue(conversations);

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(requirePermissionMock).toHaveBeenCalledWith('clinical:communications:read');
    expect(listChatConversationsMock).toHaveBeenCalledWith('nutrishift');
    expect(json).toEqual({ ok: true, conversations });
  });

  it('returns JSON 401 when unauthenticated (no HTML redirect)', async () => {
    getApiStaffSessionMock.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Unauthorized: staff session required',
    });

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.ok).toBe(false);
    expect(listChatConversationsMock).not.toHaveBeenCalled();
  });

  it('returns JSON 403 when lacking clinical:communications:read permission', async () => {
    requirePermissionMock.mockRejectedValue(new Error('Forbidden: missing permission'));

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.ok).toBe(false);
    expect(listChatConversationsMock).not.toHaveBeenCalled();
  });
});
