import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../domain/contracts/channel-adapter';
import type { MetaWhatsAppConfig } from '../../domain/provider-account.types';
import {
  validateAttachment,
  uploadToMetaMedia,
  type ValidatedAttachment,
} from '@/lib/media/attachment-uploader';

export class MetaWhatsAppAdapter implements IChannelAdapter<MetaWhatsAppConfig> {
  readonly channelType = 'whatsapp' as const;
  readonly providerType = 'meta_whatsapp';

  async dispatch(
    config: MetaWhatsAppConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;

    // Process primary attachment if provided
    let primaryAttachment: ValidatedAttachment | null = null;
    let uploadedMediaId: string | null = null;

    if (payload.attachments && payload.attachments.length > 0) {
      primaryAttachment = validateAttachment(payload.attachments[0], 'whatsapp');
      if (primaryAttachment.buffer && primaryAttachment.buffer.length > 0) {
        uploadedMediaId = await uploadToMetaMedia(config, primaryAttachment);
      }
    }

    const cleanNumber = payload.destination.replace(/[^\d+]/g, '');

    // Construct request body (template-based, document/media, or direct text)
    const requestBody: Record<string, unknown> = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanNumber,
    };

    if (payload.templateKey) {
      requestBody.type = 'template';
      const components: Array<Record<string, unknown>> = [];

      // If attachment exists, attach as template header component
      if (primaryAttachment) {
        const isDoc = primaryAttachment.mimeType === 'application/pdf';
        const mediaObj = uploadedMediaId
          ? { id: uploadedMediaId, ...(isDoc ? { filename: primaryAttachment.filename } : {}) }
          : { link: primaryAttachment.url, ...(isDoc ? { filename: primaryAttachment.filename } : {}) };

        components.push({
          type: 'header',
          parameters: [
            {
              type: isDoc ? 'document' : 'image',
              [isDoc ? 'document' : 'image']: mediaObj,
            },
          ],
        });
      }

      if (payload.templatePositionalParams && payload.templatePositionalParams.length > 0) {
        components.push({
          type: 'body',
          parameters: payload.templatePositionalParams.map((val) => ({
            type: 'text',
            text: String(val),
          })),
        });
      } else if (payload.templateVariables) {
        components.push({
          type: 'body',
          parameters: Object.entries(payload.templateVariables).map(([, val]) => ({
            type: 'text',
            text: String(val),
          })),
        });
      }

      requestBody.template = {
        name: payload.templateKey,
        language: { code: payload.templateLanguageCode || 'ar' },
        components,
      };
    } else if (primaryAttachment) {
      // Document or Media message
      const isDoc = primaryAttachment.mimeType === 'application/pdf';
      const mediaKey = isDoc ? 'document' : 'image';
      requestBody.type = mediaKey;

      const mediaPayload: Record<string, unknown> = {};
      if (uploadedMediaId) {
        mediaPayload.id = uploadedMediaId;
      } else if (primaryAttachment.url) {
        mediaPayload.link = primaryAttachment.url;
      }

      if (isDoc) {
        mediaPayload.filename = primaryAttachment.filename;
      }

      const captionText = primaryAttachment.caption || payload.body;
      if (captionText) {
        mediaPayload.caption = captionText;
      }

      requestBody[mediaKey] = mediaPayload;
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
      console.error(
        `[MetaWhatsAppAdapter:response:error] to=${payload.destination} httpStatus=${response.status} response=${errText}`
      );
      throw new Error(
        `Meta WhatsApp Dispatch Error (HTTP ${response.status}): ${errText}`
      );
    }

    const json = (await response.json()) as {
      messages?: Array<{ id: string }>;
    };

    const providerMessageId = json.messages?.[0]?.id || `wamid-${Date.now()}`;

    console.info(
      `[MetaWhatsAppAdapter:response:success] to=${payload.destination} providerMessageId=${providerMessageId}`,
      JSON.stringify(json)
    );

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
