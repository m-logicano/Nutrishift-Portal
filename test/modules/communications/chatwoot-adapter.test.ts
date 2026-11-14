import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ChatwootAdapter } from '@/modules/communications/infrastructure/adapters/chatwoot.adapter';
import type { ChatwootConfig } from '@/modules/communications/domain/provider-account.types';
import type { ChannelDispatchPayload } from '@/modules/communications/domain/contracts/channel-adapter';

describe('ChatwootAdapter', () => {
  let adapter: ChatwootAdapter;

  const mockConfig: ChatwootConfig = {
    baseUrl: 'https://chatwoot.mdibridge.com',
    apiAccessToken: 'test_chatwoot_token_xyz',
    accountId: 1,
    inboxId: 1,
  };

  const mockPayload: ChannelDispatchPayload = {
    messageId: 'msg-uuid-cw-1',
    tenantId: 'nutrishift',
    recipientId: 'patient-303',
    destination: '+201012345678',
    body: 'Hello from NutriShift clinical support team.',
    idempotencyKey: 'idemp-cw-1',
    metadata: {
      conversationId: 42,
    },
  };

  beforeEach(() => {
    adapter = new ChatwootAdapter();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dispatches outgoing message to Chatwoot conversation endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 1045,
        content: mockPayload.body,
        message_type: 'outgoing',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await adapter.dispatch(mockConfig, mockPayload);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];

    expect(calledUrl).toBe('https://chatwoot.mdibridge.com/api/v1/accounts/1/conversations/42/messages');
    expect(calledInit.method).toBe('POST');
    expect(calledInit.headers).toEqual({
      api_access_token: 'test_chatwoot_token_xyz',
      'Content-Type': 'application/json',
    });

    const parsedBody = JSON.parse(calledInit.body);
    expect(parsedBody.content).toBe(mockPayload.body);
    expect(parsedBody.message_type).toBe('outgoing');

    expect(result.success).toBe(true);
    expect(result.providerMessageId).toBe('1045');
  });

  it('throws error when Chatwoot API returns non-200', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => 'Forbidden: Invalid token',
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(adapter.dispatch(mockConfig, mockPayload)).rejects.toThrow(
      'Chatwoot Dispatch Error (HTTP 403): Forbidden: Invalid token'
    );
  });

  it('evaluates health check correctly via account details', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 1,
        name: 'Nutrishift Clinic',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const health = await adapter.checkHealth(mockConfig);
    expect(health.isHealthy).toBe(true);
    expect(health.message).toContain('Nutrishift Clinic');
  });
});
