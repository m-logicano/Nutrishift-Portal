import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';
import { decryptCredentials } from '@/lib/crypto/vault';
import type { ProviderAccountEntity } from '@/server/db/schema';
import type { IWebhookVerifier, WebhookVerificationResult } from '../domain/contracts/webhook-verifier';
import { providerAccountRepo } from '../infrastructure/provider-account.repo';

export interface WebhookSecretLookupOptions {
  providerType: CommunicationProviderType;
  channel?: CommunicationChannel;
  receiverIdentity?: string | null;
  vaultSecretFields: string[];
  envVarNames: string[];
  configIdentityFields?: string[];
}

export interface ResolvedWebhookSecrets {
  secrets: string[];
  matchedAccount: ProviderAccountEntity | null;
}

function decryptAccountConfig(account: ProviderAccountEntity): Record<string, unknown> {
  try {
    return decryptCredentials<Record<string, unknown>>(
      account.credentials_encrypted,
      account.tenant_id || 'system_global'
    );
  } catch {
    return {};
  }
}

function extractSecretsFromConfig(config: Record<string, unknown>, fields: string[]): string[] {
  const extracted: string[] = [];
  for (const field of fields) {
    const val = config[field];
    if (typeof val === 'string' && val.trim().length > 0) {
      extracted.push(val.trim());
    }
  }
  return extracted;
}

function matchesIdentity(
  account: ProviderAccountEntity,
  config: Record<string, unknown>,
  receiverIdentity: string,
  configFields: string[]
): boolean {
  const cleanTarget = receiverIdentity.replace(/^whatsapp:/, '').trim();
  const cleanSender = account.sender_identity.replace(/^whatsapp:/, '').trim();
  if (account.sender_identity === receiverIdentity || cleanSender === cleanTarget) {
    return true;
  }
  return configFields.some((field) => {
    const val = config[field];
    return (typeof val === 'string' || typeof val === 'number') && String(val).trim() === receiverIdentity.trim();
  });
}

function collectEnvSecrets(envVarNames: string[]): string[] {
  const values: string[] = [];
  for (const envName of envVarNames) {
    const val = process.env[envName]?.trim();
    if (val) {
      values.push(val);
    }
  }
  return values;
}

/**
 * Resolves valid webhook verification secrets for a provider, preferring the matched
 * tenant Vault account's configured secret first and configured server env secrets only
 * when no per-account override is set.
 */
export async function resolveWebhookSecrets(
  options: WebhookSecretLookupOptions
): Promise<ResolvedWebhookSecrets> {
  const accounts = await providerAccountRepo.findEnabledByProviderType(options.providerType);
  const configIdentityFields = options.configIdentityFields ?? [];
  const secrets = new Set<string>();
  let matchedAccount: ProviderAccountEntity | null = null;

  if (options.receiverIdentity) {
    for (const acc of accounts) {
      const config = decryptAccountConfig(acc);
      if (matchesIdentity(acc, config, options.receiverIdentity, configIdentityFields)) {
        matchedAccount = acc;
        for (const s of extractSecretsFromConfig(config, options.vaultSecretFields)) {
          secrets.add(s);
        }
        break;
      }
    }
  }

  // If the matched account specified its own Vault secret(s), isolate strictly to those secrets.
  if (matchedAccount && secrets.size > 0) {
    return { secrets: Array.from(secrets), matchedAccount };
  }

  if (!matchedAccount) {
    for (const acc of accounts) {
      const config = decryptAccountConfig(acc);
      for (const s of extractSecretsFromConfig(config, options.vaultSecretFields)) {
        secrets.add(s);
      }
    }
  }

  for (const envSecret of collectEnvSecrets(options.envVarNames)) {
    secrets.add(envSecret);
  }

  return {
    secrets: Array.from(secrets),
    matchedAccount,
  };
}

/**
 * Verifies an inbound webhook request against any resolved candidate secret in constant time.
 */
export async function verifyWebhookSignatureAgainstSecrets(
  verifier: IWebhookVerifier,
  rawBody: string | Buffer,
  headers: Record<string, string | string[] | undefined>,
  url: string,
  secrets: string[]
): Promise<WebhookVerificationResult> {
  let lastReason = 'Invalid webhook signature';
  for (const secret of secrets) {
    const res = await verifier.verify({ rawBody, headers, url, secret });
    if (res.isValid) {
      return { isValid: true };
    }
    if (res.reason) {
      lastReason = res.reason;
    }
  }
  return { isValid: false, reason: lastReason };
}

export function extractNormalizedHeaders(request: Request): Record<string, string | undefined> {
  const headersRecord: Record<string, string | undefined> = {};
  request.headers.forEach((val, key) => {
    headersRecord[key.toLowerCase()] = val;
  });
  return headersRecord;
}

export function tryParseWebhookJson<T extends object>(rawBody: string): T | null {
  if (!rawBody.trim()) {
    return {} as T;
  }
  try {
    const parsed = JSON.parse(rawBody);
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    return null;
  }
}
