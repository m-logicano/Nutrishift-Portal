import { describe, it, expect } from 'vitest';
import {
  CommunicationOutboxPayloadSchema,
  type CommunicationOutboxPayload,
} from '@/modules/communications/domain/outbox-payload.types';

describe('CommunicationOutboxPayloadSchema validation', () => {
  const validPayload: CommunicationOutboxPayload = {
    messageId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    tenantId: 'nutrishift',
    channel: 'whatsapp',
    providerAccountId: 'prov-wa-01',
    providerType: 'evolution_api',
    destination: '+201277831932',
    priority: 5,
    dispatchPayload: {
      messageId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      tenantId: 'nutrishift',
      recipientId: 'pat-12345',
      destination: '+201277831932',
      body: 'Welcome to Nutrishift! Please complete your assessment.',
      idempotencyKey: 'assess:apt-1:form-1:whatsapp:initial',
    },
  };

  it('should validate a complete valid outbox payload', () => {
    const parsed = CommunicationOutboxPayloadSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.messageId).toBe(validPayload.messageId);
      expect(parsed.data.channel).toBe('whatsapp');
      expect(parsed.data.dispatchPayload.destination).toBe('+201277831932');
    }
  });

  it('should reject payload with non-UUID messageId', () => {
    const invalid = {
      ...validPayload,
      messageId: 'not-a-uuid',
    };
    const parsed = CommunicationOutboxPayloadSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('should reject payload with invalid channel', () => {
    const invalid = {
      ...validPayload,
      channel: 'carrier_pigeon',
    };
    const parsed = CommunicationOutboxPayloadSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('should reject payload when dispatchPayload is missing required body', () => {
    const invalid = {
      ...validPayload,
      dispatchPayload: {
        ...validPayload.dispatchPayload,
        body: '',
      },
    };
    const parsed = CommunicationOutboxPayloadSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('should accept optional fields in dispatchPayload (attachments, metadata, templates)', () => {
    const richPayload: CommunicationOutboxPayload = {
      ...validPayload,
      dispatchPayload: {
        ...validPayload.dispatchPayload,
        subject: 'Nutrishift Assessment',
        templateKey: 'assessment_invitation',
        templateVariables: { patientName: 'Mahmoud' },
        mediaUrls: ['https://example.com/logo.png'],
        attachments: [
          {
            filename: 'guide.pdf',
            mimeType: 'application/pdf',
            content: 'base64encodedcontent',
            caption: 'Patient Guide',
          },
        ],
        metadata: { branchId: 'cairo-main' },
      },
    };
    const parsed = CommunicationOutboxPayloadSchema.safeParse(richPayload);
    expect(parsed.success).toBe(true);
  });
});
