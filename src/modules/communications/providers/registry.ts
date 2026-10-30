import type { Channel, WhatsAppProvider, SMSProvider, EmailProvider } from '../types';

/**
 * Resolves the configured provider for a given communication channel from environment variables.
 * Fails loud if the configured provider is unrecognized.
 */
export function resolveProviderName(channel: Channel): string {
  switch (channel) {
    case 'whatsapp': {
      const provider = (process.env.WHATSAPP_PROVIDER || 'meta_whatsapp') as WhatsAppProvider;
      if (provider !== 'meta_whatsapp' && provider !== 'twilio_whatsapp') {
        throw new Error(`Invalid WHATSAPP_PROVIDER configured: "${provider}". Expected "meta_whatsapp" or "twilio_whatsapp".`);
      }
      return provider;
    }

    case 'sms': {
      const provider = (process.env.SMS_PROVIDER || 'unifonic') as SMSProvider;
      if (provider !== 'unifonic' && provider !== 'twilio_sms') {
        throw new Error(`Invalid SMS_PROVIDER configured: "${provider}". Expected "unifonic" or "twilio_sms".`);
      }
      return provider;
    }

    case 'email': {
      const provider = (process.env.EMAIL_PROVIDER || 'resend') as EmailProvider;
      if (provider !== 'resend') {
        throw new Error(`Invalid EMAIL_PROVIDER configured: "${provider}". Expected "resend".`);
      }
      return provider;
    }

    default:
      throw new Error(`Unsupported communication channel: "${channel}"`);
  }
}
