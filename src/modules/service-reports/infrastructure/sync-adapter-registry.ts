import type { ISyncAdapter } from '../domain/sync-adapter.port';

/**
 * Thrown when dispatching a sync rule for an adapter targetId not yet registered.
 */
export class UnregisteredSyncAdapterError extends Error {
  constructor(targetId: string) {
    super(`SyncAdapterRegistry: no adapter registered for targetId "${targetId}".`);
    this.name = 'UnregisteredSyncAdapterError';
  }
}

/**
 * Open/Closed registry holding ISyncAdapter implementations keyed by targetId.
 */
class SyncAdapterRegistryImpl {
  private readonly adapters = new Map<string, ISyncAdapter>();

  /** Registers or replaces a sync adapter under its immutable targetId. */
  register(adapter: ISyncAdapter): void {
    if (!adapter.targetId || adapter.targetId.trim().length === 0) {
      throw new Error('SyncAdapterRegistry: adapter targetId must be non-empty.');
    }
    this.adapters.set(adapter.targetId, adapter);
  }

  /** Retrieves a registered adapter by targetId, failing loud if missing. */
  get(targetId: string): ISyncAdapter {
    const adapter = this.adapters.get(targetId);
    if (!adapter) {
      throw new UnregisteredSyncAdapterError(targetId);
    }
    return adapter;
  }

  /** Returns whether a sync adapter is currently registered for targetId. */
  has(targetId: string): boolean {
    return this.adapters.has(targetId);
  }

  /** Lists all registered downstream sync target IDs. */
  listTargetIds(): readonly string[] {
    return Array.from(this.adapters.keys());
  }
}

export const syncAdapterRegistry = new SyncAdapterRegistryImpl();
