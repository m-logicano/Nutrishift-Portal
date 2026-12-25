import { assessmentFormProvider } from '@/modules/resources/infrastructure/providers/assessment-form.provider';
import { digitalProductProvider } from '@/modules/resources/infrastructure/providers/digital-product.provider';
import { dynamicLinkProvider } from '@/modules/resources/infrastructure/providers/dynamic-link.provider';
import { messageTemplateProvider } from '@/modules/resources/infrastructure/providers/message-template.provider';
import { registeredAssetProvider } from '@/modules/resources/infrastructure/providers/registered-asset.provider';
import {
  ResourceProviderRegistry,
  resourceProviderRegistry,
} from '@/modules/resources/infrastructure/resource-provider.registry';

/**
 * Composition Root registering all pluggable Resource Providers.
 * Adding a new future domain (e.g. Diet Plans, Exercise Videos) only requires registering
 * one additional IResourceProviderPort adapter here.
 */
export function registerAllResourceProviders(
  registry: ResourceProviderRegistry = resourceProviderRegistry
): void {
  const providers = [
    registeredAssetProvider,
    assessmentFormProvider,
    digitalProductProvider,
    dynamicLinkProvider,
    messageTemplateProvider,
  ];
  for (const provider of providers) {
    if (!registry.has(provider.providerKey)) {
      registry.register(provider);
    }
  }
}

const RESOURCE_BOOTSTRAP_KEY = '__nutrishiftResourceProvidersBootstrapped';

export function ensureResourceProvidersBootstrapped(): void {
  const g = globalThis as Record<string, unknown>;
  if (g[RESOURCE_BOOTSTRAP_KEY] === true && resourceProviderRegistry.listAll().length > 0) {
    return;
  }
  registerAllResourceProviders(resourceProviderRegistry);
  g[RESOURCE_BOOTSTRAP_KEY] = true;
}
