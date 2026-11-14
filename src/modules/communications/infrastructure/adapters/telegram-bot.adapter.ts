import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { TelegramBotConfig } from '../../domain/provider-account.types';

export class TelegramBotAdapter implements IChannelAdapter<TelegramBotConfig> {
  readonly channelType = 'telegram' as const;
  readonly providerType = 'telegram_bot';

  async dispatch(
    config: TelegramBotConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const attachment = payload.attachments && payload.attachments.length > 0 ? payload.attachments[0] : null;

    let endpoint = `https://api.telegram.org/bot${config.botToken}/sendMessage`;
    let requestBody: Record<string, unknown> = {
      chat_id: payload.destination,
      text: payload.body,
      parse_mode: config.parseMode || 'HTML',
    };

    if (attachment && attachment.url) {
      const isPdf = attachment.mimeType === 'application/pdf';
      endpoint = isPdf
        ? `https://api.telegram.org/bot${config.botToken}/sendDocument`
        : `https://api.telegram.org/bot${config.botToken}/sendPhoto`;

      requestBody = {
        chat_id: payload.destination,
        [isPdf ? 'document' : 'photo']: attachment.url,
        caption: attachment.caption || payload.body,
        parse_mode: config.parseMode || 'HTML',
      };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(
        `Telegram Bot Dispatch Error (HTTP ${response.status}): ${errText}`
      );
    }

    const json = (await response.json()) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };

    if (!json.ok) {
      throw new Error(
        `Telegram Bot API returned error: ${json.description || 'Unknown Telegram error'}`
      );
    }

    const providerMessageId = json.result?.message_id
      ? String(json.result.message_id)
      : `tg-${Date.now()}`;

    return {
      success: true,
      providerMessageId,
      dispatchedAt: new Date(),
      rawResponse: json,
    };
  }

  async checkHealth(config: TelegramBotConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const url = `https://api.telegram.org/bot${config.botToken}/getMe`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const latencyMs = Date.now() - start;

      if (!res.ok) {
        return {
          isHealthy: false,
          latencyMs,
          message: `Telegram API returned HTTP ${res.status}`,
        };
      }

      const json = (await res.json()) as {
        ok?: boolean;
        result?: { username?: string; first_name?: string };
      };

      if (!json.ok) {
        return {
          isHealthy: false,
          latencyMs,
          message: 'Telegram getMe returned ok: false',
        };
      }

      const botUsername = json.result?.username ? `@${json.result.username}` : 'Bot';
      return {
        isHealthy: true,
        latencyMs,
        message: `Telegram Bot connected (${botUsername})`,
      };
    } catch (err) {
      return {
        isHealthy: false,
        latencyMs: Date.now() - start,
        message: (err as Error).message,
      };
    }
  }
}

export const telegramBotAdapter = new TelegramBotAdapter();
