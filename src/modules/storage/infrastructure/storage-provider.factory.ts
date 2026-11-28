import 'server-only';
import { STORAGE_CONFIG, type StorageProviderKey } from '@/config/storage';
import { ConfigurationError } from '@/lib/errors';
import type { IStorageProvider } from '../domain/storage-provider.interface';
import { StorageProviderKeySchema } from '../domain/storage.types';
import { ERPNextStorageProvider } from './erpnext-storage.provider';
import { LocalStorageProvider } from './local-storage.provider';

export type StorageProviderFactoryFn = () => IStorageProvider;

const providerRegistry = new Map<StorageProviderKey, StorageProviderFactoryFn>([
  ['erpnext', () => new ERPNextStorageProvider()],
  ['local', () => new LocalStorageProvider()],
]);

/**
 * Registers or overrides a storage provider adapter factory (Open/Closed extensibility).
 */
export function registerStorageProvider(
  key: StorageProviderKey,
  factory: StorageProviderFactoryFn
): void {
  providerRegistry.set(key, factory);
}

/**
 * Resolves the configured active storage provider key from environment or config default.
 */
export function resolveConfiguredProviderKey(): StorageProviderKey {
  const rawProvider = process.env.STORAGE_PROVIDER?.trim() || STORAGE_CONFIG.DEFAULT_PROVIDER;
  const parsed = StorageProviderKeySchema.safeParse(rawProvider);
  if (!parsed.success) {
    throw new ConfigurationError(
      'STORAGE_PROVIDER',
      `Unsupported storage provider "${rawProvider}". Allowed: ${STORAGE_CONFIG.PROVIDERS.join(', ')}.`
    );
  }
  return parsed.data;
}

/**
 * Instantiates the active storage provider adapter via the centralized registry.
 */
export function getStorageProvider(overrideKey?: StorageProviderKey): IStorageProvider {
  const key = overrideKey ?? resolveConfiguredProviderKey();
  const factory = providerRegistry.get(key);
  if (!factory) {
    throw new ConfigurationError(
      'STORAGE_PROVIDER',
      `No storage provider adapter registered for key "${key}".`
    );
  }
  return factory();
}
