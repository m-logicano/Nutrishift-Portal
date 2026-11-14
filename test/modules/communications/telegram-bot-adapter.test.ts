import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TelegramBotAdapter } from '@/modules/communications/infrastructure/adapters/telegram-bot.adapter';
import type { TelegramBotConfig } from '@/modules/communications/domain/provider-account.types';
import type { ChannelDispatchPayload } from '@/modules/communications/domain/contracts/channel-adapter';

describe('TelegramBotAdapter', () => {
  let adapter: TelegramBotAdapter;

  const mockConfig: TelegramBotConfig = {
    botToken: '123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11',
    parseMode: 'HTML',
  };

  const mockPayload: ChannelDispatchPayload = {
    messageId: 'msg-uuid-2',
    tenantId: 'nutrishift',
    recipientId: 'patient-202',
    destination: '987654321', // chat_id
    body: '<b>Your NutriShift Diet Plan</b> is now ready.',
    idempotencyKey: 'idemp-2',
  };

  beforeEach(() => {
    adapter = new TelegramBotAdapter();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dispatches text message to Telegram Bot API and parses message_id', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        result: {
          message_id: 887766,
          date: 1731300000,
          chat: { id: 987654321, type: 'private' },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await adapter.dispatch(mockConfig, mockPayload);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];

    expect(calledUrl).toBe(`https://api.telegram.org/bot${mockConfig.botToken}/sendMessage`);
    expect(calledInit.method).toBe('POST');
    const parsedBody = JSON.parse(calledInit.body);
    expect(parsedBody.chat_id).toBe('987654321');
    expect(parsedBody.text).toBe(mockPayload.body);
    expect(parsedBody.parse_mode).toBe('HTML');

    expect(result.success).toBe(true);
    expect(result.providerMessageId).toBe('887766');
  });

  it('dispatches document attachment via sendDocument', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        result: { message_id: 991122 },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const docPayload: ChannelDispatchPayload = {
      ...mockPayload,
      attachments: [
        {
          filename: 'report.pdf',
          mimeType: 'application/pdf',
          content: 'dummy-pdf',
          url: 'https://cdn.nutrishift.com/report.pdf',
          caption: 'Lab analysis results',
        },
      ],
    };

    const result = await adapter.dispatch(mockConfig, docPayload);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];

    expect(calledUrl).toBe(`https://api.telegram.org/bot${mockConfig.botToken}/sendDocument`);
    const parsedBody = JSON.parse(calledInit.body);
    expect(parsedBody.document).toBe('https://cdn.nutrishift.com/report.pdf');
    expect(parsedBody.caption).toBe('Lab analysis results');
    expect(result.providerMessageId).toBe('991122');
  });

  it('throws informative error when Telegram API returns ok: false', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: false,
        error_code: 400,
        description: 'Bad Request: chat not found',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(adapter.dispatch(mockConfig, mockPayload)).rejects.toThrow(
      'Telegram Bot API returned error: Bad Request: chat not found'
    );
  });

  it('evaluates health check via getMe', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        result: {
          id: 123456789,
          is_bot: true,
          first_name: 'Nutrishift Bot',
          username: 'NutrishiftCareBot',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const health = await adapter.checkHealth(mockConfig);
    expect(health.isHealthy).toBe(true);
    expect(health.message).toContain('@NutrishiftCareBot');
  });
});
