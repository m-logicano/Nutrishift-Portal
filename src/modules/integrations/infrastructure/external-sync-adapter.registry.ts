import type { ExternalSyncTarget } from '@/config/integrations';
import type { ExternalPatientSyncPort } from '../domain/external-patient-sync.port';

export class ExternalSyncAdapterRegistry {
  private readonly adapters = new Map<ExternalSyncTarget, ExternalPatientSyncPort>();

  registerAdapter(adapter: ExternalPatientSyncPort): void {
    if (this.adapters.has(adapter.targetSystem)) {
      throw new Error(
        `[ExternalSyncAdapterRegistry] Duplicate adapter registration for target "${adapter.targetSystem}"`
      );
    }
    this.adapters.set(adapter.targetSystem, adapter);
  }

  upsertAdapter(adapter: ExternalPatientSyncPort): void {
    this.adapters.set(adapter.targetSystem, adapter);
  }

  getAdapter(targetSystem: ExternalSyncTarget): ExternalPatientSyncPort {
    const adapter = this.adapters.get(targetSystem);
    if (!adapter) {
      throw new Error(
        `[ExternalSyncAdapterRegistry] No adapter registered for target "${targetSystem}". Registered: [${Array.from(
          this.adapters.keys()
        ).join(', ')}]`
      );
    }
    return adapter;
  }

  hasAdapter(targetSystem: ExternalSyncTarget): boolean {
    return this.adapters.has(targetSystem);
  }

  listRegisteredTargets(): ExternalSyncTarget[] {
    return Array.from(this.adapters.keys());
  }
}

export const externalSyncAdapterRegistry = new ExternalSyncAdapterRegistry();

import { mdidietPatientSyncAdapter } from './adapters/mdidiet-patient-sync.adapter';

externalSyncAdapterRegistry.registerAdapter(mdidietPatientSyncAdapter);
