import type { DispatchMessagePayload, DispatchResult } from '../types';

/**
 * Sends a WhatsApp message via Meta Cloud API.
 * Throws immediately on HTTP or API error (fail-loud).
 */
export async function sendMetaWhatsApp(msg: DispatchMessagePayload): Promise<DispatchResult> {
  const token = process.env.META_WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneId) {
    throw new Error('Meta WhatsApp Cloud API credentials missing: META_WHATSAPP_ACCESS_TOKEN or META_WHATSAPP_PHONE_NUMBER_ID is not configured.');
  }

  // Format destination number (remove +, spaces, leading zeros if formatted)
  const cleanTo = msg.to.replace(/[^0-9]/g, '');

  let payload: Record<string, unknown>;

  if (msg.templateName) {
    // Standard template message
    payload = {
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'template',
      template: {
        name: msg.templateName,
        language: { code: msg.language || 'ar' },
        components: msg.templateData
          ? [
              {
                type: 'body',
                parameters: Object.values(msg.templateData).map(val => ({
                  type: 'text',
                  text: String(val),
                })),
              },
            ]
          : undefined,
      },
    };
  } else {
    // Plain text message
    payload = {
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'text',
      text: { body: msg.plainText || msg.subject || '' },
    };
  }

  const url = `https://graph.facebook.com/v21.0/${phoneId}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Meta WhatsApp API returned HTTP ${response.status}: ${errorText}`);
  }

  const data = (await response.json()) as { messages?: [{ id: string }] };
  const messageId = data?.messages?.[0]?.id || `meta-${Date.now()}`;

  return {
    messageId,
    provider: 'meta_whatsapp',
    channel: 'whatsapp',
    sentAt: new Date().toISOString(),
  };
}
