export type Channel = 'email' | 'whatsapp' | 'sms';

export type WhatsAppProvider = 'meta_whatsapp' | 'twilio_whatsapp' | 'evolution_api' | 'chatwoot';
export type SMSProvider = 'generic_http_sms' | 'twilio_sms';
export type EmailProvider = 'resend' | 'smtp';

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
