import type { AIOwnershipScope } from '@/config/ai';

export interface IAICredentialVault {
  encryptForScope(params: {
    readonly ownershipScope: AIOwnershipScope;
    readonly ownerTenantId: string | null;
    readonly plaintext: Readonly<Record<string, unknown>>;
  }): string;
  decryptForScope(params: {
    readonly ownershipScope: AIOwnershipScope;
    readonly ownerTenantId: string | null;
    readonly envelope: string;
  }): Record<string, unknown>;
  rotateEnvelope(params: {
    readonly ownershipScope: AIOwnershipScope;
    readonly ownerTenantId: string | null;
    readonly envelope: string;
  }): string;
}
