import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  encryptCredentials,
  decryptCredentials,
  getVaultMasterKey,
} from '@/lib/crypto/vault';

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Vault AES-256-GCM Encryption Helper', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_KEY_HEX;
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('fails loud when COMMUNICATION_VAULT_KEY is missing', () => {
    delete process.env.COMMUNICATION_VAULT_KEY;
    expect(() => getVaultMasterKey()).toThrow(/COMMUNICATION_VAULT_KEY environment variable is missing/);
  });

  it('fails loud when COMMUNICATION_VAULT_KEY has invalid length', () => {
    process.env.COMMUNICATION_VAULT_KEY = 'shortkey123';
    expect(() => getVaultMasterKey()).toThrow(/must be exactly 64 hex characters/);
  });

  it('successfully encrypts and decrypts credentials for a given tenant', () => {
    const credentials = {
      apiKey: 'sk_live_123456789',
      phoneNumberId: '987654321',
      accessToken: 'EAABwz...',
    };

    const envelope = encryptCredentials(credentials, 'tenant_cairo');
    expect(envelope).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);

    const decrypted = decryptCredentials<typeof credentials>(envelope, 'tenant_cairo');
    expect(decrypted).toEqual(credentials);
  });

  it('fails decryption if tenantId AAD does not match (cross-tenant tampering protection)', () => {
    const credentials = { token: 'secret' };
    const envelope = encryptCredentials(credentials, 'tenant_alpha');

    expect(() => decryptCredentials(envelope, 'tenant_bravo')).toThrow(/Vault Decryption Failed/);
  });

  it('fails decryption if ciphertext or auth tag is corrupted', () => {
    const envelope = encryptCredentials({ secret: 'val' }, 'tenant_1');
    const parts = envelope.split(':');
    // Tamper with ciphertext
    parts[3] = parts[3].slice(0, -2) + 'ff';
    const tampered = parts.join(':');

    expect(() => decryptCredentials(tampered, 'tenant_1')).toThrow(/Vault Decryption Failed/);
  });
});
