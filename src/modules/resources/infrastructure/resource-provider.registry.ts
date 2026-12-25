import type { ResourceProviderKey } from '@/config/resources';
import type { IResourceProviderPort } from '../domain/contracts/resource-provider.port';
import { ResourceProviderError } from '../domain/resource.errors';

/**
 * Self-registering Registry for pluggable resource providers (Rule 10).
 * Fails loud on duplicate registration or unknown provider lookup.
 */
export class ResourceProviderRegistry {
  private readonly providers = new Map<ResourceProviderKey, IResourceProviderPort>();

  register(provider: IResourceProviderPort): void {
    if (this.providers.has(provider.providerKey)) {
      throw new ResourceProviderError(
        `[ResourceProviderRegistry] Duplicate provider registration for providerKey="${provider.providerKey}".`
      );
    }
    this.providers.set(provider.providerKey, provider);
  }

  get(providerKey: ResourceProviderKey): IResourceProviderPort {
    const provider = this.providers.get(providerKey);
    if (!provider) {
      throw new ResourceProviderError(
        `[ResourceProviderRegistry] No provider registered for providerKey="${providerKey}".`
      );
    }
    return provider;
  }

  has(providerKey: ResourceProviderKey): boolean {
    return this.providers.has(providerKey);
  }

  listAll(): IResourceProviderPort[] {
    return Array.from(this.providers.values());
  }

  clear(): void {
    this.providers.clear();
  }
}

export const resourceProviderRegistry = new ResourceProviderRegistry();
