import { syncAdapterRegistry } from '../sync-adapter-registry';
import { erpNextVitalsSyncAdapter } from './erpnext-vitals.adapter';
import { inBodyLedgerSyncAdapter } from './inbody-ledger.adapter';

/**
 * Registers built-in downstream profile synchronization adapters idempotently.
 */
export function ensureSyncAdaptersRegistered(): void {
  if (!syncAdapterRegistry.has(inBodyLedgerSyncAdapter.targetId)) {
    syncAdapterRegistry.register(inBodyLedgerSyncAdapter);
  }
  if (!syncAdapterRegistry.has(erpNextVitalsSyncAdapter.targetId)) {
    syncAdapterRegistry.register(erpNextVitalsSyncAdapter);
  }
}
