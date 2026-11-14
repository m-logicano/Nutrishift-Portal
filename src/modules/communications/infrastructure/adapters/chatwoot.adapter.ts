import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { ChatwootConfig } from '../../domain/provider-account.types';

export class ChatwootAdapter implements IChannelAdapter<ChatwootConfig> {
  readonly channelType = 'whatsapp' as const;
  readonly providerType = 'chatwoot';

  async dispatch(
    config: ChatwootConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const baseUrl = config.baseUrl.replace(/\/+$/, '');
    const conversationId = (payload.metadata?.conversationId as string | number) || 1;
    const url = `${baseUrl}/api/v1/accounts/${config.accountId}/conversations/${conversationId}/messages`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        api_access_token: config.apiAccessToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content: payload.body,
        message_type: 'outgoing',
        private: false,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(
        `Chatwoot Dispatch Error (HTTP ${response.status}): ${errText}`
      );
    }

    const json = (await response.json()) as { id?: number; content?: string };
    const providerMessageId = json.id ? String(json.id) : `cw-${Date.now()}`;

    return {
      success: true,
      providerMessageId,
      dispatchedAt: new Date(),
      rawResponse: json,
    };
  }

  async checkHealth(config: ChatwootConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const baseUrl = config.baseUrl.replace(/\/+$/, '');
      const url = `${baseUrl}/api/v1/accounts/${config.accountId}`;

      const res = await fetch(url, {
        headers: { api_access_token: config.apiAccessToken },
        signal: AbortSignal.timeout(5000),
      });

      const latencyMs = Date.now() - start;

      if (!res.ok) {
        return {
          isHealthy: false,
          latencyMs,
          message: `Chatwoot returned HTTP ${res.status}`,
        };
      }

      const json = (await res.json()) as { id?: number; name?: string };
      return {
        isHealthy: true,
        latencyMs,
        message: `Chatwoot connected (Account: ${json.name || config.accountId})`,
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

export const chatwootAdapter = new ChatwootAdapter();
