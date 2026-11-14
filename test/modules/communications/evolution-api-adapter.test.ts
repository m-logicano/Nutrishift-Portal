import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EvolutionApiAdapter } from '@/modules/communications/infrastructure/adapters/evolution-api.adapter';
import type { EvolutionApiConfig } from '@/modules/communications/domain/provider-account.types';
import type { ChannelDispatchPayload } from '@/modules/communications/domain/contracts/channel-adapter';

describe('EvolutionApiAdapter', () => {
  let adapter: EvolutionApiAdapter;

  const mockConfig: EvolutionApiConfig = {
    baseUrl: 'https://evolution.mdibridge.com',
    apiKey: 'test-api-key-12345',
    instanceName: 'nutrishift-main',
  };

  const mockPayload: ChannelDispatchPayload = {
    messageId: 'msg-uuid-1',
    tenantId: 'nutrishift',
    recipientId: 'patient-101',
    destination: '+20 101 234 5678',
    body: 'Your appointment reminder is confirmed.',
    idempotencyKey: 'idemp-1',
  };

  beforeEach(() => {
    adapter = new EvolutionApiAdapter();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dispatches text message to Evolution API and extracts message ID', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        key: {
          id: 'BAE5F6G7H8',
          remoteJid: '201012345678@s.whatsapp.net',
        },
        status: 'PENDING',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await adapter.dispatch(mockConfig, mockPayload);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];

    expect(calledUrl).toBe('https://evolution.mdibridge.com/message/sendText/nutrishift-main');
    expect(calledInit.method).toBe('POST');
    expect(calledInit.headers).toEqual({
      apikey: 'test-api-key-12345',
      'Content-Type': 'application/json',
    });

    const parsedBody = JSON.parse(calledInit.body);
    expect(parsedBody.number).toBe('201012345678'); // Non-digits stripped
    expect(parsedBody.text).toBe(mockPayload.body);

    expect(result.success).toBe(true);
    expect(result.providerMessageId).toBe('BAE5F6G7H8');
  });

  it('dispatches media message when payload includes attachment', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        key: { id: 'MEDIA-999' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const mediaPayload: ChannelDispatchPayload = {
      ...mockPayload,
      attachments: [
        {
          filename: 'diet-plan.pdf',
          mimeType: 'application/pdf',
          content: 'dummy-content',
          url: 'https://cdn.nutrishift.com/diet-plan.pdf',
          caption: 'Here is your diet plan',
        },
      ],
    };

    const result = await adapter.dispatch(mockConfig, mediaPayload);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];

    expect(calledUrl).toBe('https://evolution.mdibridge.com/message/sendMedia/nutrishift-main');
    const parsedBody = JSON.parse(calledInit.body);
    expect(parsedBody.mediatype).toBe('document');
    expect(parsedBody.media).toBe('https://cdn.nutrishift.com/diet-plan.pdf');
    expect(parsedBody.caption).toBe('Here is your diet plan');
    expect(result.providerMessageId).toBe('MEDIA-999');
  });

  it('throws informative error on HTTP non-200 response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized: Invalid apikey',
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(adapter.dispatch(mockConfig, mockPayload)).rejects.toThrow(
      'Evolution API Dispatch Error (HTTP 401): Unauthorized: Invalid apikey'
    );
  });

  it('evaluates health check correctly when instance is open', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        instance: { state: 'open' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const health = await adapter.checkHealth(mockConfig);
    expect(health.isHealthy).toBe(true);
    expect(health.message).toContain('connected');
  });

  it('evaluates health check as unhealthy when instance is connecting/close', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        instance: { state: 'close' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const health = await adapter.checkHealth(mockConfig);
    expect(health.isHealthy).toBe(false);
    expect(health.message).toContain('Scan QR code');
  });
});
