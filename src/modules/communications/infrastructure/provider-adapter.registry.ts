import type {
  IChannelAdapter,
  ChannelType,
} from '../domain/contracts/channel-adapter';

export class ProviderAdapterRegistry {
  private adapters: Map<string, IChannelAdapter> = new Map();

  private makeKey(channel: ChannelType, providerType: string): string {
    return `${channel.toLowerCase()}:${providerType.toLowerCase()}`;
  }

  registerAdapter(adapter: IChannelAdapter): void {
    const key = this.makeKey(adapter.channelType, adapter.providerType);
    this.adapters.set(key, adapter);
  }

  getAdapter<TConfig = unknown>(
    channel: ChannelType,
    providerType: string
  ): IChannelAdapter<TConfig> {
    const key = this.makeKey(channel, providerType);
    const adapter = this.adapters.get(key);

    if (!adapter) {
      throw new Error(
        `Adapter Registry Error: No registered channel adapter found for channel "${channel}" and provider "${providerType}". Available keys: [${Array.from(
          this.adapters.keys()
        ).join(', ')}]`
      );
    }

    return adapter as IChannelAdapter<TConfig>;
  }

  hasAdapter(channel: ChannelType, providerType: string): boolean {
    return this.adapters.has(this.makeKey(channel, providerType));
  }

  clear(): void {
    this.adapters.clear();
  }
}

export const providerAdapterRegistry = new ProviderAdapterRegistry();

// Auto-register built-in adapters
import { metaWhatsAppAdapter } from './adapters/meta-whatsapp.adapter';
import { twilioSmsAdapter, twilioWhatsAppAdapter } from './adapters/twilio.adapter';
import { resendEmailAdapter, customSmtpAdapter } from './adapters/email.adapter';
import { genericHttpSmsAdapter } from './adapters/generic-http.adapter';
import { evolutionApiAdapter } from './adapters/evolution-api.adapter';
import { telegramBotAdapter } from './adapters/telegram-bot.adapter';
import { chatwootAdapter } from './adapters/chatwoot.adapter';

providerAdapterRegistry.registerAdapter(metaWhatsAppAdapter);
providerAdapterRegistry.registerAdapter(twilioSmsAdapter);
providerAdapterRegistry.registerAdapter(twilioWhatsAppAdapter);
providerAdapterRegistry.registerAdapter(resendEmailAdapter);
providerAdapterRegistry.registerAdapter(customSmtpAdapter);
providerAdapterRegistry.registerAdapter(genericHttpSmsAdapter);
providerAdapterRegistry.registerAdapter(evolutionApiAdapter);
providerAdapterRegistry.registerAdapter(telegramBotAdapter);
providerAdapterRegistry.registerAdapter(chatwootAdapter);
