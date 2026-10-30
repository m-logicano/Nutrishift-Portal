export type Channel = 'email' | 'whatsapp' | 'sms';

export type WhatsAppProvider = 'meta_whatsapp' | 'twilio_whatsapp';
export type SMSProvider = 'unifonic' | 'twilio_sms';
export type EmailProvider = 'resend';

export interface DispatchMessagePayload {
  channel: Channel;
  to: string;
  templateName?: string;
  language?: 'ar' | 'en';
  templateData?: Record<string, string>;
  subject?: string;
  htmlBody?: string;
  plainText?: string;
}

export interface DispatchResult {
  messageId: string;
  provider: string;
  channel: Channel;
  sentAt: string;
}
