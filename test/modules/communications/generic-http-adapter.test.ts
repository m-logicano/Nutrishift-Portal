import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GenericHttpSmsAdapter } from '@/modules/communications/infrastructure/adapters/generic-http.adapter';
import type { GenericHttpConfig } from '@/modules/communications/domain/provider-account.types';

describe('GenericHttpSmsAdapter', () => {
  let adapter: GenericHttpSmsAdapter;

  beforeEach(() => {
    adapter = new GenericHttpSmsAdapter();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('correctly interpolates tags into templates', () => {
    const template = 'Hello {{destination}}, your code from {{senderIdentity}} is {{body}}. Ref: {{refId}}';
    const context = {
      destination: '+201012345678',
      senderIdentity: 'Nutrishift',
      body: '9845',
      refId: 'TX-999',
    };

    const result = adapter.interpolate(template, context);
    expect(result).toBe('Hello +201012345678, your code from Nutrishift is 9845. Ref: TX-999');
  });

  it('evaluates success correctly based on status and patterns', () => {
    // 200 without pattern
    expect(adapter.evaluateSuccess({ ok: true }, 200)).toBe(true);

    // Non-200 status
    expect(adapter.evaluateSuccess({ ok: true }, 500)).toBe(false);

    // Key=value match
    expect(adapter.evaluateSuccess({ status: '1', msg: 'Sent' }, 200, 'status=1')).toBe(true);
    expect(adapter.evaluateSuccess({ status: '0', msg: 'Failed' }, 200, 'status=1')).toBe(false);

    // String substring match
    expect(adapter.evaluateSuccess('Message submitted successfully', 200, 'successfully')).toBe(true);
    expect(adapter.evaluateSuccess('Quota exceeded', 200, 'successfully')).toBe(false);
  });

  it('extracts message ID using dot notation', () => {
    const body = {
      data: {
        message: {
          id: 'msg_98765',
        },
      },
    };

    expect(adapter.extractMessageId(body, 'data.message.id')).toBe('msg_98765');
    expect(adapter.extractMessageId(body, 'data.id')).toBeNull();
    expect(adapter.extractMessageId(body, '')).toBeNull();
  });

  it('dispatches POST_JSON request and parses success and messageId', async () => {
    const config: GenericHttpConfig = {
      endpointUrl: 'https://api.smsmisr.com/v2/send',
      httpMethod: 'POST_JSON',
      headersJson: '{"Authorization": "Bearer token123"}',
      bodyTemplate: '{"mobile": "{{destination}}", "text": "{{body}}", "sender": "{{senderIdentity}}"}',
      successPattern: 'code=1901',
      messageIdPath: 'data.id',
    };

    const mockResponse = {
      code: '1901',
      message: 'Submitted',
      data: {
        id: 'smsmisr_uuid_123',
      },
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const result = await adapter.dispatch(config, {
      messageId: 'msg_1',
      tenantId: 'nutrishift',
      recipientId: 'pat_1',
      destination: '+201012345678',
      body: 'Your appointment is confirmed',
      senderIdentity: 'Nutrishift',
      idempotencyKey: 'idem_1',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe('https://api.smsmisr.com/v2/send');
    expect(calledInit?.method).toBe('POST');
    expect(calledInit?.headers).toEqual(
      expect.objectContaining({
        Authorization: 'Bearer token123',
        'Content-Type': 'application/json',
      })
    );
    expect(JSON.parse(calledInit?.body as string)).toEqual({
      mobile: '+201012345678',
      text: 'Your appointment is confirmed',
      sender: 'Nutrishift',
    });

    expect(result.success).toBe(true);
    expect(result.providerMessageId).toBe('smsmisr_uuid_123');
  });

  it('dispatches GET request with query params', async () => {
    const config: GenericHttpConfig = {
      endpointUrl: 'https://gateway.example.com/api/send',
      httpMethod: 'GET',
      bodyTemplate: 'to={{destination}}&msg={{body}}&from={{senderIdentity}}',
      successPattern: 'OK',
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Status: OK', { status: 200 })
    );

    const result = await adapter.dispatch(config, {
      messageId: 'msg_2',
      tenantId: 'nutrishift',
      recipientId: 'pat_2',
      destination: '+201011111111',
      body: 'Hello World',
      senderIdentity: 'Clinic',
      idempotencyKey: 'idem_2',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe('https://gateway.example.com/api/send?to=+201011111111&msg=Hello World&from=Clinic');
    expect(calledInit?.method).toBe('GET');
    expect(result.success).toBe(true);
  });

  it('fails loud when vendor returns HTTP error or success pattern mismatch', async () => {
    const config: GenericHttpConfig = {
      endpointUrl: 'https://api.smsmisr.com/v2/send',
      httpMethod: 'POST_JSON',
      bodyTemplate: '{"text": "{{body}}"}',
      successPattern: 'code=1901',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ code: '1902', error: 'Invalid Token' }), {
        status: 200,
      })
    );

    await expect(
      adapter.dispatch(config, {
        messageId: 'msg_3',
        tenantId: 'nutrishift',
        recipientId: 'pat_3',
        destination: '+201000000000',
        body: 'Test',
        senderIdentity: 'Nutrishift',
        idempotencyKey: 'idem_3',
      })
    ).rejects.toThrow(/Generic HTTP SMS Gateway Error/);
  });
});
