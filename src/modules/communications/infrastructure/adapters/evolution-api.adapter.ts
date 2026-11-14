import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { EvolutionApiConfig } from '../../domain/provider-account.types';

export class EvolutionApiAdapter implements IChannelAdapter<EvolutionApiConfig> {
  readonly channelType = 'whatsapp' as const;
  readonly providerType = 'evolution_api';

  async dispatch(
    config: EvolutionApiConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const baseUrl = config.baseUrl.replace(/\/+$/, '');
    const cleanNumber = payload.destination.replace(/\D/g, '');

    // Check if attachment exists
    const attachment = payload.attachments && payload.attachments.length > 0 ? payload.attachments[0] : null;

    let endpoint = `${baseUrl}/message/sendText/${encodeURIComponent(config.instanceName)}`;
    let requestBody: Record<string, unknown> = {
      number: cleanNumber,
      text: payload.body,
    };

    if (attachment && (attachment.url || attachment.content)) {
      endpoint = `${baseUrl}/message/sendMedia/${encodeURIComponent(config.instanceName)}`;
      const isPdf = attachment.mimeType === 'application/pdf';
      let mediaSource = attachment.url || '';
      if (!mediaSource && attachment.content) {
        const base64 = Buffer.isBuffer(attachment.content)
          ? attachment.content.toString('base64')
          : Buffer.from(attachment.content).toString('base64');
        mediaSource = `data:${attachment.mimeType};base64,${base64}`;
      }

      requestBody = {
        number: cleanNumber,
        media: mediaSource,
        mediatype: isPdf ? 'document' : 'image',
        caption: attachment.caption || payload.body,
        fileName: attachment.filename || (isPdf ? 'document.pdf' : 'image.jpg'),
      };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(
        `Evolution API Dispatch Error (HTTP ${response.status}): ${errText}`
      );
    }

    const json = (await response.json()) as {
      key?: { id?: string };
      messageId?: string;
      id?: string;
    };

    const providerMessageId =
      json.key?.id || json.messageId || json.id || `evo-${Date.now()}`;

    return {
      success: true,
      providerMessageId,
      dispatchedAt: new Date(),
      rawResponse: json,
    };
  }

  async checkHealth(config: EvolutionApiConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const baseUrl = config.baseUrl.replace(/\/+$/, '');
      const url = `${baseUrl}/instance/connectionState/${encodeURIComponent(config.instanceName)}`;

      const res = await fetch(url, {
        headers: { apikey: config.apiKey },
        signal: AbortSignal.timeout(5000),
      });

      const latencyMs = Date.now() - start;

      if (!res.ok) {
        return {
          isHealthy: false,
          latencyMs,
          message: `Evolution API returned HTTP ${res.status}`,
        };
      }

      const json = (await res.json()) as {
        instance?: { state?: string };
        state?: string;
      };

      const state = json.instance?.state || json.state || 'unknown';
      const isOpen = state === 'open';

      return {
        isHealthy: isOpen,
        latencyMs,
        message: isOpen
          ? `Evolution API connected (Instance: ${config.instanceName}, State: ${state})`
          : `Evolution API instance state is "${state}" (Scan QR code to reconnect)`,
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

export const evolutionApiAdapter = new EvolutionApiAdapter();
