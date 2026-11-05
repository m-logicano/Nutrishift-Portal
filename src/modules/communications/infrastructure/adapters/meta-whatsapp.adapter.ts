import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';
import type { MetaWhatsAppConfig } from '../../domain/provider-account.types';

export class MetaWhatsAppAdapter implements IChannelAdapter<MetaWhatsAppConfig> {
  readonly channelType = 'whatsapp' as const;
  readonly providerType = 'meta_whatsapp';

  async dispatch(
    config: MetaWhatsAppConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;

    // Construct request body (either template-based or direct text)
    const requestBody: Record<string, unknown> = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: payload.destination.replace(/[^\d+]/g, ''),
    };

    if (payload.templateKey) {
      requestBody.type = 'template';
      requestBody.template = {
        name: payload.templateKey,
        language: { code: 'ar' },
        components: payload.templateVariables
          ? [
              {
                type: 'body',
                parameters: Object.entries(payload.templateVariables).map(([, val]) => ({
                  type: 'text',
                  text: String(val),
                })),
              },
            ]
          : [],
      };
    } else {
      requestBody.type = 'text';
      requestBody.text = { preview_url: false, body: payload.body };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(
        `Meta WhatsApp Dispatch Error (HTTP ${response.status}): ${errText}`
      );
    }

    const json = (await response.json()) as {
      messages?: Array<{ id: string }>;
    };

    const providerMessageId = json.messages?.[0]?.id || `wamid-${Date.now()}`;

    return {
      success: true,
      providerMessageId,
      dispatchedAt: new Date(),
      rawResponse: json,
    };
  }

  async checkHealth(config: MetaWhatsAppConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}?fields=verified_name,quality_rating`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${config.accessToken}` },
      });
      const latencyMs = Date.now() - start;
      return {
        isHealthy: res.ok,
        latencyMs,
        message: res.ok ? 'Meta WhatsApp Cloud API connected' : `HTTP ${res.status}`,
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

export const metaWhatsAppAdapter = new MetaWhatsAppAdapter();
