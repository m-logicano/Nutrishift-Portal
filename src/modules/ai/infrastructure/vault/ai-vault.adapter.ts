import type { AIOwnershipScope } from '@/config/ai';
import { decryptCredentials, encryptCredentials, rotateCredentials } from '@/lib/crypto/vault';
import { ProviderConfigError } from '../../domain/ai.errors';
import type { IAICredentialVault } from '../../domain/contracts/ai-vault.port';

function resolveAadTenant(ownershipScope: AIOwnershipScope, ownerTenantId: string | null): string | null {
  if (ownershipScope === 'tenant' || ownershipScope === 'user_byok') {
    const clean = ownerTenantId?.trim();
    if (!clean) {
      throw new ProviderConfigError(
        `Vault AAD Error: ownerTenantId is required when ownershipScope is "${ownershipScope}".`
      );
    }
    return clean;
  }
  return null;
}

export class AIVaultAdapter implements IAICredentialVault {
  encryptForScope(params: {
    readonly ownershipScope: AIOwnershipScope;
    readonly ownerTenantId: string | null;
    readonly plaintext: Readonly<Record<string, unknown>>;
  }): string {
    const aadTenant = resolveAadTenant(params.ownershipScope, params.ownerTenantId);
    return encryptCredentials(params.plaintext, aadTenant);
  }

  decryptForScope(params: {
    readonly ownershipScope: AIOwnershipScope;
    readonly ownerTenantId: string | null;
    readonly envelope: string;
  }): Record<string, unknown> {
    const aadTenant = resolveAadTenant(params.ownershipScope, params.ownerTenantId);
    return decryptCredentials<Record<string, unknown>>(params.envelope, aadTenant);
  }

  rotateEnvelope(params: {
    readonly ownershipScope: AIOwnershipScope;
    readonly ownerTenantId: string | null;
    readonly envelope: string;
  }): string {
    const aadTenant = resolveAadTenant(params.ownershipScope, params.ownerTenantId);
    return rotateCredentials(params.envelope, aadTenant);
  }
}

export const aiVaultAdapter = new AIVaultAdapter();
