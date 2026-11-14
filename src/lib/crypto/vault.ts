import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12;
const ENVELOPE_PREFIX = 'v1';

/**
 * Returns the 256-bit encryption master key from the environment.
 * Strict fail-loud policy: throws immediately if the key is missing or not 32 bytes (64 hex chars).
 */
export function getVaultMasterKey(): Buffer {
  const hexKey = process.env.COMMUNICATION_VAULT_KEY?.trim();
  if (!hexKey) {
    throw new Error(
      'Security Exception: COMMUNICATION_VAULT_KEY environment variable is missing. Vault cannot initialize.'
    );
  }

  if (hexKey.length !== 64) {
    throw new Error(
      `Security Exception: COMMUNICATION_VAULT_KEY must be exactly 64 hex characters (32 bytes). Provided length: ${hexKey.length}`
    );
  }

  return Buffer.from(hexKey, 'hex');
}

/**
 * Returns the previous 256-bit encryption master key from the environment if configured.
 * Used for zero-downtime key rotation.
 */
export function getPreviousVaultMasterKey(): Buffer | null {
  const hexKey = process.env.COMMUNICATION_VAULT_KEY_PREVIOUS?.trim();
  if (!hexKey) {
    return null;
  }

  if (hexKey.length !== 64) {
    throw new Error(
      `Security Exception: COMMUNICATION_VAULT_KEY_PREVIOUS must be exactly 64 hex characters (32 bytes). Provided length: ${hexKey.length}`
    );
  }

  return Buffer.from(hexKey, 'hex');
}

/**
 * Encrypts an arbitrary credentials payload using AES-256-GCM.
 * Binds tenantId as Additional Authenticated Data (AAD) to prevent cross-tenant key forgery.
 *
 * @param data Credentials object to encrypt
 * @param tenantId Tenant/Clinic isolation boundary (used as AAD)
 * @returns Serialized encrypted envelope: "v1:<iv_hex>:<tag_hex>:<ciphertext_hex>"
 */
export function encryptCredentials<T extends object>(
  data: T,
  tenantId?: string | null
): string {
  const masterKey = getVaultMasterKey();
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, masterKey, iv);

  const aad = Buffer.from(tenantId?.trim() || 'system_global', 'utf8');
  cipher.setAAD(aad);

  const serializedPlaintext = JSON.stringify(data);
  const encrypted = Buffer.concat([
    cipher.update(serializedPlaintext, 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return `${ENVELOPE_PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function tryDecryptWithKey<T = unknown>(
  envelope: string,
  key: Buffer,
  tenantId?: string | null
): T {
  const parts = envelope.split(':');
  if (parts.length !== 4 || parts[0] !== ENVELOPE_PREFIX) {
    throw new Error(
      `Vault Decryption Error: Unsupported envelope format. Expected "v1:<iv>:<tag>:<ciphertext>".`
    );
  }

  const [, ivHex, tagHex, cipherHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');
  const ciphertext = Buffer.from(cipherHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  const aad = Buffer.from(tenantId?.trim() || 'system_global', 'utf8');
  decipher.setAAD(aad);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString('utf8')) as T;
}

/**
 * Decrypts an AES-256-GCM credentials envelope and verifies authentication tag and AAD.
 * Supports zero-downtime key rotation via fallback to COMMUNICATION_VAULT_KEY_PREVIOUS.
 *
 * @param envelope Serialized envelope: "v1:<iv_hex>:<tag_hex>:<ciphertext_hex>"
 * @param tenantId Tenant/Clinic isolation boundary (must match the encryption AAD)
 * @returns Decrypted object of type T
 */
export function decryptCredentials<T = unknown>(
  envelope: string,
  tenantId?: string | null
): T {
  if (!envelope || typeof envelope !== 'string') {
    throw new Error('Vault Decryption Error: Envelope is empty or invalid.');
  }

  const masterKey = getVaultMasterKey();

  try {
    return tryDecryptWithKey<T>(envelope, masterKey, tenantId);
  } catch (primaryErr) {
    const prevKey = getPreviousVaultMasterKey();
    if (prevKey) {
      try {
        return tryDecryptWithKey<T>(envelope, prevKey, tenantId);
      } catch {
        // Fallback also failed; throw authoritative error below
      }
    }

    throw new Error(
      `Vault Decryption Failed: Tampered ciphertext, invalid AAD for tenant "${tenantId || 'system_global'}", or corrupted payload: ${
        (primaryErr as Error).message
      }`
    );
  }
}

/**
 * Re-encrypts an envelope with the current primary master key.
 * Used during key rotation cutover to re-encrypt credentials that were encrypted with the previous key.
 */
export function rotateCredentials(
  envelope: string,
  tenantId?: string | null
): string {
  const data = decryptCredentials<object>(envelope, tenantId);
  return encryptCredentials(data, tenantId);
}
