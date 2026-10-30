import type { DispatchMessagePayload, DispatchResult } from '../types';

/**
 * Sends a WhatsApp message via Twilio API.
 * Throws immediately on HTTP or API error (fail-loud).
 */
export async function sendTwilioWhatsApp(msg: DispatchMessagePayload): Promise<DispatchResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER; // e.g. +14155238886

  if (!accountSid || !authToken || !fromNumber) {
    throw new Error('Twilio WhatsApp credentials missing: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_WHATSAPP_NUMBER is not configured.');
  }

  const cleanTo = msg.to.startsWith('+') ? msg.to : `+${msg.to.replace(/[^0-9]/g, '')}`;
  const fromFormatted = fromNumber.startsWith('whatsapp:') ? fromNumber : `whatsapp:${fromNumber}`;
  const toFormatted = cleanTo.startsWith('whatsapp:') ? cleanTo : `whatsapp:${cleanTo}`;

  const textBody = msg.plainText || msg.subject || (msg.templateData ? Object.entries(msg.templateData).map(([k, v]) => `${k}: ${v}`).join('\n') : '');

  const formData = new URLSearchParams();
  formData.append('From', fromFormatted);
  formData.append('To', toFormatted);
  formData.append('Body', textBody);

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Twilio WhatsApp API returned HTTP ${response.status}: ${errorText}`);
  }

  const data = (await response.json()) as { sid?: string };

  return {
    messageId: data?.sid || `twilio-${Date.now()}`,
    provider: 'twilio_whatsapp',
    channel: 'whatsapp',
    sentAt: new Date().toISOString(),
  };
}
