import { describe, expect, it } from 'vitest';
import type { AIProviderFieldDescriptor } from '../ai-provider.types';
import {
  buildCredentialHints,
  compileDynamicFieldSchema,
  mergeRotatedCredentials,
} from '../dynamic-schema-compiler';

const SAMPLE_FIELDS: readonly AIProviderFieldDescriptor[] = [
  {
    key: 'apiKey',
    labelEn: 'API Key',
    labelAr: 'المفتاح',
    fieldType: 'password',
    secret: true,
    required: true,
    validation: { minLength: 8, maxLength: 100 },
  },
  {
    key: 'secondarySecret',
    labelEn: 'Secondary Secret',
    labelAr: 'سر إضافي',
    fieldType: 'password',
    secret: true,
    required: true,
  },
  {
    key: 'auth.baseUrl',
    labelEn: 'Base URL',
    labelAr: 'الرابط الأساسي',
    fieldType: 'url',
    secret: false,
    required: false,
  },
  {
    key: 'retries',
    labelEn: 'Retries',
    labelAr: 'المحاولات',
    fieldType: 'number',
    secret: false,
    required: false,
    validation: { min: 0, max: 5 },
  },
];

describe('dynamic-schema-compiler', () => {
  it('compiles strict Zod validator supporting dot-paths and bounds in create mode', () => {
    const schema = compileDynamicFieldSchema(SAMPLE_FIELDS, { mode: 'create' });

    const valid = schema.safeParse({
      apiKey: 'sk-test-123456',
      secondarySecret: 'sec-998877',
      auth: { baseUrl: 'https://api.example.com/v1' },
      retries: '2',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.retries).toBe(2);
    }

    const missingSecret = schema.safeParse({
      apiKey: 'short',
      auth: { baseUrl: 'https://api.example.com/v1' },
    });
    expect(missingSecret.success).toBe(false);

    const invalidBounds = schema.safeParse({
      apiKey: 'sk-test-123456',
      secondarySecret: 'sec-998877',
      retries: 99,
    });
    expect(invalidBounds.success).toBe(false);
  });

  it('allows blank secret inputs during update mode and preserves untouched secrets on rotation', () => {
    const updateSchema = compileDynamicFieldSchema(SAMPLE_FIELDS, { mode: 'update' });
    const parsedPatch = updateSchema.parse({
      apiKey: 'sk-rotated-999999',
      secondarySecret: '',
      auth: { baseUrl: 'https://new-gateway.example.com' },
    });

    const merged = mergeRotatedCredentials(
      SAMPLE_FIELDS,
      {
        apiKey: 'sk-old-111111',
        secondarySecret: 'keep-this-untouched',
        auth: { baseUrl: 'https://old.example.com' },
      },
      parsedPatch
    );

    expect(merged).toEqual({
      apiKey: 'sk-rotated-999999',
      secondarySecret: 'keep-this-untouched',
      auth: { baseUrl: 'https://new-gateway.example.com' },
    });
  });

  it('generates redacted hints without leaking full secret plaintext', () => {
    const hints = buildCredentialHints(SAMPLE_FIELDS, {
      apiKey: 'AIzaSyTest1234569x2Q',
      secondarySecret: 'short',
      auth: { baseUrl: 'https://generativelanguage.googleapis.com' },
    });

    expect(hints.apiKey).toBe('AIza••••9x2Q');
    expect(hints.secondarySecret).toBe('••••');
    expect(hints['auth.baseUrl']).toBe('https://generativelanguage.googleapis.com');
  });

  it('rejects duplicate keys or schemas exceeding max field count', () => {
    expect(() =>
      compileDynamicFieldSchema([SAMPLE_FIELDS[0], SAMPLE_FIELDS[0]], { mode: 'create' })
    ).toThrow(/Duplicate field descriptor/);

    const oversized: AIProviderFieldDescriptor[] = Array.from({ length: 26 }, (_, i) => ({
      key: `field_${i}`,
      labelEn: `Field ${i}`,
      labelAr: `حقل ${i}`,
      fieldType: 'text',
      secret: false,
      required: false,
    }));
    expect(() => compileDynamicFieldSchema(oversized, { mode: 'create' })).toThrow(/exceeding max limit/);
  });
});
