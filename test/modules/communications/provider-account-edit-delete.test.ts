import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { decryptCredentials } from '@/lib/crypto/vault';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Provider Account Update, Delete & Branch Filtering', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  beforeEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('updates account metadata without modifying credentials if not provided', async () => {
    const created = await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'email',
      providerType: 'resend',
      accountName: 'Initial Resend',
      senderIdentity: 'billing@nutri-shift.com',
      unencryptedConfig: {
        apiKey: 're_original_key_123',
        fromEmail: 'billing@nutri-shift.com',
        fromName: 'Nutrishift Initial',
      },
      priority: 10,
    });

    const updated = await providerAccountRepo.updateAccount({
      id: created.id,
      accountName: 'Renamed Resend',
      priority: 2,
    });

    expect(updated.account_name).toBe('Renamed Resend');
    expect(updated.priority).toBe(2);

    // Verify credentials remain valid and unchanged
    const decrypted = decryptCredentials<{ apiKey: string }>(
      updated.credentials_encrypted,
      'clinic_cairo'
    );
    expect(decrypted.apiKey).toBe('re_original_key_123');
  });

  it('re-encrypts credentials when unencryptedConfig is updated', async () => {
    const created = await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Twilio SMS',
      senderIdentity: '+201000000001',
      unencryptedConfig: {
        accountSid: 'ACold_sid_1234567890',
        authToken: 'old_secret_1234567890',
        fromNumber: '+201000000001',
      },
    });

    const updated = await providerAccountRepo.updateAccount({
      id: created.id,
      unencryptedConfig: {
        accountSid: 'ACnew_sid_9999999999',
        authToken: 'new_secret_rotated_12345',
        fromNumber: '+201000000099',
      },
    });

    const decrypted = decryptCredentials<{ accountSid: string; authToken: string }>(
      updated.credentials_encrypted,
      'clinic_cairo'
    );
    expect(decrypted.accountSid).toBe('ACnew_sid_9999999999');
    expect(decrypted.authToken).toBe('new_secret_rotated_12345');
  });

  it('deletes an account successfully', async () => {
    const created = await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      accountName: 'Temporary WhatsApp',
      senderIdentity: 'phone_temp',
      unencryptedConfig: {
        accessToken: 'temp_token',
        phoneNumberId: 'phone_temp',
        wabaId: 'waba_temp',
      },
    });

    expect(await providerAccountRepo.findById(created.id)).not.toBeNull();

    const deleted = await providerAccountRepo.deleteAccount(created.id);
    expect(deleted).toBe(true);

    expect(await providerAccountRepo.findById(created.id)).toBeNull();
  });

  it('filters candidates correctly by branch_id', async () => {
    // 1. Tenant Default
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Tenant Default SMS',
      senderIdentity: '+201000000000',
      unencryptedConfig: {
        accountSid: 'ACtenant_sid_1234567',
        authToken: 'secret_1234567890_token',
        fromNumber: '+201000000000',
      },
      priority: 10,
    });

    // 2. Branch Specific
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_cairo',
      branchId: 'branch_heliopolis',
      channel: 'sms',
      providerType: 'twilio_sms',
      accountName: 'Heliopolis Branch SMS',
      senderIdentity: '+201000000002',
      unencryptedConfig: {
        accountSid: 'ACbranch_sid_1234567',
        authToken: 'secret_1234567890_token',
        fromNumber: '+201000000002',
      },
      priority: 5,
    });

    const branchCandidates = await providerAccountRepo.findCandidates(
      'sms',
      'clinic_cairo',
      null,
      'branch_heliopolis'
    );

    expect(branchCandidates.length).toBe(2);
    expect(branchCandidates.some((c) => c.branch_id === 'branch_heliopolis')).toBe(true);
  });
});
