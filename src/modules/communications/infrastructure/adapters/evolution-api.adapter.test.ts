import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelDispatchPayload } from '../../domain/contracts/channel-adapter';
import type { EvolutionApiConfig } from '../../domain/provider-account.types';
import { EvolutionApiAdapter } from './evolution-api.adapter';

const TEST_CONFIG: EvolutionApiConfig = {
  baseUrl: 'https://evo.example.com/',
  apiKey: 'test-api-key',
  instanceName: 'Nutrishift-Test',
};

const TEST_PAYLOAD: ChannelDispatchPayload = {
  messageId: 'msg-1',
  tenantId: 'nutrishift',
  recipientId: 'PAT-2026-00009',
  destination: '+201068181426',
  body: 'Hello from Nutrishift',
  idempotencyKey: 'idem-1',
};

describe('EvolutionApiAdapter', () => {
  let adapter: EvolutionApiAdapter;
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    adapter = new EvolutionApiAdapter();
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('dispatches a text message to sendText and extracts providerMessageId', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ key: { id: 'BAE51234' } }), { status: 201 })
    );

    const result = await adapter.dispatch(TEST_CONFIG, TEST_PAYLOAD);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://evo.example.com/message/sendText/Nutrishift-Test',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ number: '201068181426', text: 'Hello from Nutrishift' }),
      })
    );
    expect(result.success).toBe(true);
    expect(result.providerMessageId).toBe('BAE51234');
  });

  it('normalizes local Egyptian numbers without country code before dispatch', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ key: { id: 'EG-LOCAL-1' } }), { status: 201 })
    );

    const result = await adapter.dispatch(TEST_CONFIG, {
      ...TEST_PAYLOAD,
      destination: '01009432541',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://evo.example.com/message/sendText/Nutrishift-Test',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ number: '201009432541', text: 'Hello from Nutrishift' }),
      })
    );
    expect(result.providerMessageId).toBe('EG-LOCAL-1');
  });

  it('preserves valid non-Egyptian international numbers', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ key: { id: 'INTL-1' } }), { status: 201 })
    );

    await adapter.dispatch(TEST_CONFIG, {
      ...TEST_PAYLOAD,
      destination: '+966501234567',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://evo.example.com/message/sendText/Nutrishift-Test',
      expect.objectContaining({
        body: JSON.stringify({ number: '966501234567', text: 'Hello from Nutrishift' }),
      })
    );
  });

  it('fails loudly without calling Evolution API when destination phone is invalid', async () => {
    await expect(
      adapter.dispatch(TEST_CONFIG, { ...TEST_PAYLOAD, destination: '12345' })
    ).rejects.toThrow('Invalid WhatsApp destination phone number "12345"');

    await expect(
      adapter.dispatch(TEST_CONFIG, { ...TEST_PAYLOAD, destination: '+201999999999' })
    ).rejects.toThrow('Invalid WhatsApp destination phone number "+201999999999"');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('dispatches buffered attachments as base64 data URIs to sendMedia', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ key: { id: 'MEDIA-123' } }), { status: 201 })
    );

    const result = await adapter.dispatch(TEST_CONFIG, {
      ...TEST_PAYLOAD,
      attachments: [
        {
          filename: 'plan.pdf',
          mimeType: 'application/pdf',
          content: Buffer.from('pdf-bytes'),
          caption: 'Your plan',
        },
      ],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://evo.example.com/message/sendMedia/Nutrishift-Test',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          number: '201068181426',
          media: `data:application/pdf;base64,${Buffer.from('pdf-bytes').toString('base64')}`,
          mediatype: 'document',
          caption: 'Your plan',
          fileName: 'plan.pdf',
        }),
      })
    );
    expect(result.providerMessageId).toBe('MEDIA-123');
  });

  it('fails loudly without inline restarts on Connection Closed or HTTP 400 errors', async () => {
    const closedBody = JSON.stringify({
      status: 500,
      error: 'Internal Server Error',
      response: { message: 'Connection Closed' },
    });
    fetchMock.mockResolvedValueOnce(new Response(closedBody, { status: 500 }));

    await expect(adapter.dispatch(TEST_CONFIG, TEST_PAYLOAD)).rejects.toThrow(
      'Evolution API Dispatch Error (HTTP 500)'
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(new Response('Bad Request', { status: 400 }));
    await expect(adapter.dispatch(TEST_CONFIG, TEST_PAYLOAD)).rejects.toThrow(
      'Evolution API Dispatch Error (HTTP 400): Bad Request'
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports checkHealth accurately for open, closed, and non-ok responses', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ instance: { state: 'open' } }), { status: 200 })
    );
    const openHealth = await adapter.checkHealth(TEST_CONFIG);
    expect(openHealth.isHealthy).toBe(true);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ instance: { state: 'close' } }), { status: 200 })
    );
    const closedHealth = await adapter.checkHealth(TEST_CONFIG);
    expect(closedHealth.isHealthy).toBe(false);
    expect(closedHealth.message).toContain('close');

    fetchMock.mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }));
    const errorHealth = await adapter.checkHealth(TEST_CONFIG);
    expect(errorHealth.isHealthy).toBe(false);
    expect(errorHealth.message).toBe('Evolution API returned HTTP 503');
  });
});
