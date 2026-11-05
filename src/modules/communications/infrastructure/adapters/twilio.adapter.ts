import type {
  IChannelAdapter,
  ChannelDispatchPayload,
  ChannelDispatchResponse,
  ChannelHealthCheckResult,
} from '../../../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';
import type { TwilioConfig } from '../../domain/provider-account.types';

abstract class BaseTwilioAdapter {
  protected getBasicAuth(config: TwilioConfig): string {
    return `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`;
  }

  async checkHealth(config: TwilioConfig): Promise<ChannelHealthCheckResult> {
    const start = Date.now();
    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}.json`;
      const res = await fetch(url, {
        headers: { Authorization: this.getBasicAuth(config) },
      });
      const latencyMs = Date.now() - start;
      return {
        isHealthy: res.ok,
        latencyMs,
        message: res.ok ? 'Twilio Account Active' : `HTTP ${res.status}`,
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

export class TwilioSmsAdapter extends BaseTwilioAdapter implements IChannelAdapter<TwilioConfig> {
  readonly channelType = 'sms' as const;
  readonly providerType = 'twilio_sms';

  async dispatch(
    config: TwilioConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`;

    const formData = new URLSearchParams();
    formData.append('From', config.fromNumber);
    formData.append('To', payload.destination);
    formData.append('Body', payload.body);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: this.getBasicAuth(config),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Twilio SMS API Error (HTTP ${response.status}): ${errText}`);
    }

    const data = (await response.json()) as { sid?: string };

    return {
      success: true,
      providerMessageId: data.sid || `sms-${Date.now()}`,
      dispatchedAt: new Date(),
      rawResponse: data,
    };
  }
}

export class TwilioWhatsAppAdapter
  extends BaseTwilioAdapter
  implements IChannelAdapter<TwilioConfig>
{
  readonly channelType = 'whatsapp' as const;
  readonly providerType = 'twilio_whatsapp';

  async dispatch(
    config: TwilioConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse> {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`;

    const from = config.fromNumber.startsWith('whatsapp:')
      ? config.fromNumber
      : `whatsapp:${config.fromNumber}`;

    const to = payload.destination.startsWith('whatsapp:')
      ? payload.destination
      : `whatsapp:${payload.destination}`;

    const formData = new URLSearchParams();
    formData.append('From', from);
    formData.append('To', to);
    formData.append('Body', payload.body);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: this.getBasicAuth(config),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Twilio WhatsApp API Error (HTTP ${response.status}): ${errText}`);
    }

    const data = (await response.json()) as { sid?: string };

    return {
      success: true,
      providerMessageId: data.sid || `wa-twilio-${Date.now()}`,
      dispatchedAt: new Date(),
      rawResponse: data,
    };
  }
}

export const twilioSmsAdapter = new TwilioSmsAdapter();
export const twilioWhatsAppAdapter = new TwilioWhatsAppAdapter();
