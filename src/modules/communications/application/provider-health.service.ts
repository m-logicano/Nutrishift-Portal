import { providerAccountRepo } from '../infrastructure/provider-account.repo';
import { providerAdapterRegistry } from '../infrastructure/provider-adapter.registry';
import { decryptCredentials } from '@/lib/crypto/vault';
import type { ChannelHealthCheckResult } from '../../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';
import type { CommunicationChannel } from '@/config/communications';

export class ProviderHealthService {
  /**
   * Probes an external provider account to verify credential validity and connectivity.
   */
  async checkAccountHealth(accountId: string): Promise<ChannelHealthCheckResult> {
    const account = await providerAccountRepo.findById(accountId);
    if (!account) {
      throw new Error(`Provider Health Error: Account "${accountId}" not found.`);
    }

    const adapter = providerAdapterRegistry.getAdapter(
      account.channel as CommunicationChannel,
      account.provider_type
    );

    const decryptedConfig = decryptCredentials(
      account.credentials_encrypted,
      account.tenant_id || 'system_global'
    );

    const result = await adapter.checkHealth(decryptedConfig);
    const newStatus = result.isHealthy ? 'healthy' : 'failing';

    await providerAccountRepo.updateHealthStatus(accountId, newStatus);
    return result;
  }
}

export const providerHealthService = new ProviderHealthService();
