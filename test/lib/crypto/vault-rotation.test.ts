import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  encryptCredentials,
  decryptCredentials,
  rotateCredentials,
  getVaultMasterKey,
  getPreviousVaultMasterKey,
} from '@/lib/crypto/vault';

const KEY_A = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const KEY_B = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
const KEY_C = 'aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899';

describe('Vault Master Key Rotation (User Story 5 - T044, T045, T046)', () => {
  const originalKey = process.env.COMMUNICATION_VAULT_KEY;
  const originalPrevKey = process.env.COMMUNICATION_VAULT_KEY_PREVIOUS;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = KEY_A;
    delete process.env.COMMUNICATION_VAULT_KEY_PREVIOUS;
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalKey;
    if (originalPrevKey) {
      process.env.COMMUNICATION_VAULT_KEY_PREVIOUS = originalPrevKey;
    } else {
      delete process.env.COMMUNICATION_VAULT_KEY_PREVIOUS;
    }
  });

  it('encrypts and decrypts with current master key', () => {
    const payload = { apiKey: 'secret_live_key', token: 'tok_abc' };
    const envelope = encryptCredentials(payload, 'tenant-1');
    const decrypted = decryptCredentials<{ apiKey: string; token: string }>(envelope, 'tenant-1');

    expect(decrypted).toEqual(payload);
  });

  it('decrypts envelope using previous key when current key has been rotated', () => {
    // Encrypt with KEY_A
    const payload = { token: 'my_persistent_token' };
    const envelope = encryptCredentials(payload, 'tenant-1');

    // Rotate: Current is now KEY_B, Previous is KEY_A
    process.env.COMMUNICATION_VAULT_KEY = KEY_B;
    process.env.COMMUNICATION_VAULT_KEY_PREVIOUS = KEY_A;

    // Decrypt should succeed via fallback
    const decrypted = decryptCredentials<{ token: string }>(envelope, 'tenant-1');
    expect(decrypted).toEqual(payload);
  });

  it('fails decryption when current key does not match and no previous key is configured', () => {
    const payload = { token: 'secret' };
    const envelope = encryptCredentials(payload, 'tenant-1');

    // Switch to KEY_B without setting PREVIOUS
    process.env.COMMUNICATION_VAULT_KEY = KEY_B;
    delete process.env.COMMUNICATION_VAULT_KEY_PREVIOUS;

    expect(() => decryptCredentials(envelope, 'tenant-1')).toThrow(/Vault Decryption Failed/);
  });

  it('fails decryption when neither current nor previous key matches', () => {
    const payload = { token: 'secret' };
    const envelope = encryptCredentials(payload, 'tenant-1');

    // Set KEY_B as current, KEY_C as previous (neither is KEY_A)
    process.env.COMMUNICATION_VAULT_KEY = KEY_B;
    process.env.COMMUNICATION_VAULT_KEY_PREVIOUS = KEY_C;

    expect(() => decryptCredentials(envelope, 'tenant-1')).toThrow(/Vault Decryption Failed/);
  });

  it('rotates credentials: decrypts with previous key and re-encrypts with current key', () => {
    // 1. Encrypt with KEY_A
    const payload = { webhookSecret: 'whsec_old_key' };
    const oldEnvelope = encryptCredentials(payload, 'tenant-clinic');

    // 2. Rotate keys
    process.env.COMMUNICATION_VAULT_KEY = KEY_B;
    process.env.COMMUNICATION_VAULT_KEY_PREVIOUS = KEY_A;

    // 3. Re-encrypt with new master key
    const newEnvelope = rotateCredentials(oldEnvelope, 'tenant-clinic');
    expect(newEnvelope).not.toBe(oldEnvelope);

    // 4. Remove previous key completely to ensure newEnvelope decrypts with KEY_B alone
    delete process.env.COMMUNICATION_VAULT_KEY_PREVIOUS;

    const decrypted = decryptCredentials<{ webhookSecret: string }>(newEnvelope, 'tenant-clinic');
    expect(decrypted).toEqual(payload);
  });

  it('validates previous key format when configured', () => {
    process.env.COMMUNICATION_VAULT_KEY_PREVIOUS = 'too-short';
    expect(() => getPreviousVaultMasterKey()).toThrow(/must be exactly 64 hex characters/);
  });
});
