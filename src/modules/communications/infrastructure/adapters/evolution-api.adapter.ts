import { EVOLUTION_API_CONFIG } from '@/config/communications';
import { toWhatsAppE164 } from '@/lib/phone/phone-utils';
import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { EvolutionApiConfig } from '../../domain/provider-account.types';

interface PreparedEvolutionRequest {
  endpoint: string;
  body: Record<string, unknown>;
}

interface EvolutionSuccessJson {
  key?: { id?: string };
  messageId?: string;
  id?: string;
}

type EvolutionHttpResult =
  | { ok: true; status: number; json: EvolutionSuccessJson }
  | { ok: false; status: number; errorText: string };

/**
 * Channel adapter for self-hosted Evolution API (Baileys WhatsApp).
 * Fails loudly on transport or socket errors so BullMQ/worker retries and health checks handle recovery.
 */
export class EvolutionApiAdapter implements IChannelAdapter<EvolutionApiConfig> {
  readonly channelType = 'whatsapp' as const;
  readonly providerType = 'evolution_api';

  async dispatch(
    config: EvolutionApiConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const cleanNumber = toWhatsAppE164(payload.destination);
    if (!cleanNumber) {
      throw new Error(
        `Evolution API Dispatch Error: Invalid WhatsApp destination phone number "${payload.destination}"`
      );
    }
    const prepared = this.buildDispatchRequest(config, payload, cleanNumber);
    const result = await this.postJson(prepared.endpoint, config.apiKey, prepared.body);

    if (!result.ok) {
      return this.throwDispatchError(cleanNumber, result.status, result.errorText);
    }

    return this.buildSuccessResponse(cleanNumber, result.json);
  }

  async checkHealth(config: EvolutionApiConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const baseUrl = this.normalizeBaseUrl(config.baseUrl);
      const url = `${baseUrl}/instance/connectionState/${encodeURIComponent(config.instanceName)}`;
      const res = await fetch(url, {
        headers: { apikey: config.apiKey },
        signal: AbortSignal.timeout(EVOLUTION_API_CONFIG.healthCheckTimeoutMs),
      });
      return await this.buildHealthResult(config.instanceName, res, Date.now() - start);
    } catch (err) {
      return {
        isHealthy: false,
        latencyMs: Date.now() - start,
        message: (err as Error).message,
      };
    }
  }

  private normalizeBaseUrl(baseUrl: string): string {
    return baseUrl.replace(/\/+$/, '');
  }

  private buildDispatchRequest(
    config: EvolutionApiConfig,
    payload: ChannelDispatchPayload,
    cleanNumber: string
  ): PreparedEvolutionRequest {
    const baseUrl = this.normalizeBaseUrl(config.baseUrl);
    const encodedInstance = encodeURIComponent(config.instanceName);
    const attachment = payload.attachments?.[0] ?? null;

    if (!attachment || (!attachment.url && !attachment.content)) {
      return {
        endpoint: `${baseUrl}/message/sendText/${encodedInstance}`,
        body: { number: cleanNumber, text: payload.body },
      };
    }

    return this.buildMediaRequest(baseUrl, encodedInstance, cleanNumber, payload.body, attachment);
  }

  private buildMediaRequest(
    baseUrl: string,
    encodedInstance: string,
    cleanNumber: string,
    bodyText: string,
    attachment: NonNullable<ChannelDispatchPayload['attachments']>[number]
  ): PreparedEvolutionRequest {
    const isPdf = attachment.mimeType === 'application/pdf';
    const mediaSource = attachment.url || this.encodeAttachmentDataUri(attachment);
    return {
      endpoint: `${baseUrl}/message/sendMedia/${encodedInstance}`,
      body: {
        number: cleanNumber,
        media: mediaSource,
        mediatype: isPdf ? 'document' : 'image',
        caption: attachment.caption || bodyText,
        fileName: attachment.filename || (isPdf ? 'document.pdf' : 'image.jpg'),
      },
    };
  }

  private encodeAttachmentDataUri(
    attachment: NonNullable<ChannelDispatchPayload['attachments']>[number]
  ): string {
    const base64 = Buffer.isBuffer(attachment.content)
      ? attachment.content.toString('base64')
      : Buffer.from(attachment.content).toString('base64');
    return `data:${attachment.mimeType};base64,${base64}`;
  }

  private async postJson(
    endpoint: string,
    apiKey: string,
    body: Record<string, unknown>
  ): Promise<EvolutionHttpResult> {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { apikey: apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(EVOLUTION_API_CONFIG.dispatchTimeoutMs),
    });
    if (!response.ok) {
      return { ok: false, status: response.status, errorText: await response.text() };
    }
    return {
      ok: true,
      status: response.status,
      json: (await response.json()) as EvolutionSuccessJson,
    };
  }

  private throwDispatchError(cleanNumber: string, status: number, errorText: string): never {
    console.error(
      `[EvolutionApiAdapter:response:error] number=${cleanNumber} httpStatus=${status} response=${errorText}`
    );
    throw new Error(`Evolution API Dispatch Error (HTTP ${status}): ${errorText}`);
  }

  private buildSuccessResponse(cleanNumber: string, json: EvolutionSuccessJson): ChannelDispatchResponse {
    const providerMessageId = json.key?.id || json.messageId || json.id || `evo-${Date.now()}`;
    console.info(
      `[EvolutionApiAdapter:response:success] number=${cleanNumber} providerMessageId=${providerMessageId}`,
      JSON.stringify(json)
    );
    return {
      success: true,
      providerMessageId,
      dispatchedAt: new Date(),
      rawResponse: json,
    };
  }

  private async buildHealthResult(
    instanceName: string,
    res: Response,
    latencyMs: number
  ): Promise<ChannelHealthCheckResult> {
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
        ? `Evolution API connected (Instance: ${instanceName}, State: ${state})`
        : `Evolution API instance state is "${state}" (Scan QR code to reconnect)`,
    };
  }
}

export const evolutionApiAdapter = new EvolutionApiAdapter();
