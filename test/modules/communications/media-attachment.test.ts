import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  validateAttachment,
  base64ToBuffer,
  bufferToBase64,
  uploadToMetaMedia,
} from '@/lib/media/attachment-uploader';
import { MetaWhatsAppAdapter } from '@/modules/communications/infrastructure/adapters/meta-whatsapp.adapter';
import { ResendEmailAdapter } from '@/modules/communications/infrastructure/adapters/email.adapter';
import { communicationService } from '@/modules/communications/application/communication.service';
import { providerVaultService } from '@/modules/communications/application/provider-vault.service';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import type { MetaWhatsAppConfig, ResendConfig } from '@/modules/communications/domain/provider-account.types';

describe('PDF Document & Media Attachment Engine (Phase 13 / Priority 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    communicationMessageRepo.clear();
  });

  describe('Attachment Validation & Processing', () => {
    it('validates a correct PDF meal plan attachment with buffer content', () => {
      const samplePdfBuffer = Buffer.from('%PDF-1.4\nSample Diet Plan PDF Content\n%%EOF');
      const validated = validateAttachment(
        {
          filename: 'diet_plan_dr_ahmed.pdf',
          mimeType: 'application/pdf',
          content: samplePdfBuffer,
          caption: 'خطة وجبات الأسبوع الأول',
        },
        'whatsapp'
      );

      expect(validated.filename).toBe('diet_plan_dr_ahmed.pdf');
      expect(validated.mimeType).toBe('application/pdf');
      expect(validated.buffer).toBeInstanceOf(Buffer);
      expect(validated.sizeBytes).toBe(samplePdfBuffer.length);
      expect(validated.caption).toBe('خطة وجبات الأسبوع الأول');
    });

    it('converts base64 content to buffer and preserves exact bytes', () => {
      const rawText = 'Lab blood test results: HbA1c 5.4%, Fasting Glucose 92 mg/dL';
      const base64 = Buffer.from(rawText).toString('base64');

      const validated = validateAttachment(
        {
          filename: 'lab_results.pdf',
          mimeType: 'application/pdf',
          content: base64,
        },
        'email'
      );

      expect(validated.buffer.toString('utf-8')).toBe(rawText);
      expect(validated.base64).toBe(base64);
      expect(base64ToBuffer(validated.base64)).toEqual(validated.buffer);
      expect(bufferToBase64(validated.buffer)).toBe(base64);
    });

    it('fails loudly when MIME type is unauthorized', () => {
      expect(() =>
        validateAttachment(
          {
            filename: 'malicious_script.exe',
            mimeType: 'application/x-msdownload',
            content: Buffer.from('4D5A'),
          },
          'whatsapp'
        )
      ).toThrow('Invalid attachment MIME type "application/x-msdownload"');
    });

    it('fails loudly when filename extension does not match MIME type', () => {
      expect(() =>
        validateAttachment(
          {
            filename: 'diet_plan.exe',
            mimeType: 'application/pdf',
            content: Buffer.from('%PDF-1.4'),
          },
          'whatsapp'
        )
      ).toThrow('does not match expected MIME type "application/pdf"');
    });

    it('fails loudly when attachment is empty (0 bytes)', () => {
      expect(() =>
        validateAttachment(
          {
            filename: 'empty.pdf',
            mimeType: 'application/pdf',
            content: Buffer.alloc(0),
          },
          'whatsapp'
        )
      ).toThrow('is empty (0 bytes)');
    });

    it('fails loudly when file exceeds WhatsApp 16MB size limit', () => {
      // 17 MB buffer
      const oversizedBuffer = Buffer.alloc(17 * 1024 * 1024);

      expect(() =>
        validateAttachment(
          {
            filename: 'huge_scan.pdf',
            mimeType: 'application/pdf',
            content: oversizedBuffer,
          },
          'whatsapp'
        )
      ).toThrow('exceeds maximum size limit for channel "whatsapp"');
    });
  });

  describe('uploadToMetaMedia()', () => {
    const mockConfig: MetaWhatsAppConfig = {
      accessToken: 'EAAG_test_token_123',
      phoneNumberId: 'phone_id_999',
      wabaId: 'waba_id_888',
      apiVersion: 'v21.0',
    };

    it('uploads binary to Meta Graph API media endpoint and returns media ID', async () => {
      const mockMetaResponse = { id: 'wamid_media_upload_777' };
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(mockMetaResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const validated = validateAttachment(
        {
          filename: 'invoice_1001.pdf',
          mimeType: 'application/pdf',
          content: Buffer.from('%PDF-1.4 Sample Invoice'),
        },
        'whatsapp'
      );

      const mediaId = await uploadToMetaMedia(mockConfig, validated);

      expect(mediaId).toBe('wamid_media_upload_777');
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://graph.facebook.com/v21.0/phone_id_999/media',
        expect.objectContaining({
          method: 'POST',
          headers: {
            Authorization: 'Bearer EAAG_test_token_123',
          },
        })
      );
    });

    it('fails loudly when Meta Graph API media upload returns an HTTP error', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'Invalid file format or corrupted binary' } }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const validated = validateAttachment(
        {
          filename: 'corrupted.pdf',
          mimeType: 'application/pdf',
          content: Buffer.from('bad_data'),
        },
        'whatsapp'
      );

      await expect(uploadToMetaMedia(mockConfig, validated)).rejects.toThrow(
        'Meta WhatsApp Media Upload Failed (HTTP 400)'
      );
    });
  });

  describe('MetaWhatsAppAdapter Document Message Dispatch', () => {
    const adapter = new MetaWhatsAppAdapter();
    const mockConfig: MetaWhatsAppConfig = {
      accessToken: 'EAAG_test_token_123',
      phoneNumberId: 'phone_id_999',
      wabaId: 'waba_id_888',
      apiVersion: 'v21.0',
    };

    it('uploads attachment to Meta Media and dispatches document message', async () => {
      const fetchSpy = vi
        // 1st call: uploadToMetaMedia
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ id: 'meta_media_id_555' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        // 2nd call: dispatch message
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ messages: [{ id: 'wamid.HBgLMjAxMDU1N' }] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );

      const pdfBuffer = Buffer.from('%PDF-1.4 Clinical Meal Plan');

      const response = await adapter.dispatch(mockConfig, {
        messageId: 'msg_doc_1',
        tenantId: 'clinic_main',
        recipientId: '+201011122233',
        destination: '+201011122233',
        body: 'مرفق خطتك الغذائية المخصصة',
        attachments: [
          {
            filename: 'weekly_diet.pdf',
            mimeType: 'application/pdf',
            content: pdfBuffer,
            caption: 'خطة الأسبوع الأول',
          },
        ],
        idempotencyKey: 'idem-doc-1',
      });

      expect(response.success).toBe(true);
      expect(response.providerMessageId).toBe('wamid.HBgLMjAxMDU1N');
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      // Verify the dispatched payload to messages endpoint
      const secondCallArgs = fetchSpy.mock.calls[1];
      expect(secondCallArgs[0]).toBe('https://graph.facebook.com/v21.0/phone_id_999/messages');
      const sentBody = JSON.parse(secondCallArgs[1]?.body as string);
      expect(sentBody.type).toBe('document');
      expect(sentBody.document).toEqual({
        id: 'meta_media_id_555',
        filename: 'weekly_diet.pdf',
        caption: 'خطة الأسبوع الأول',
      });
    });
  });

  describe('ResendEmailAdapter Attachment Dispatch', () => {
    const adapter = new ResendEmailAdapter();
    const mockConfig: ResendConfig = {
      apiKey: 're_test_key_123',
      fromEmail: 'clinic@nutrishift.net',
      fromName: 'Nutrishift Clinic',
    };

    it('attaches base64-encoded PDF and dispatches via Resend API', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'resend_email_id_999' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const pdfContent = Buffer.from('%PDF-1.4 Invoice Receipt');

      const response = await adapter.dispatch(mockConfig, {
        messageId: 'msg_email_doc_1',
        tenantId: 'clinic_main',
        recipientId: 'patient@example.com',
        destination: 'patient@example.com',
        subject: 'فاتورة الحجز ورقم الإيصال',
        body: '<p>مرفق فاتورة الكشف الطبي</p>',
        attachments: [
          {
            filename: 'invoice_receipt.pdf',
            mimeType: 'application/pdf',
            content: pdfContent,
          },
        ],
        idempotencyKey: 'idem-email-doc-1',
      });

      expect(response.success).toBe(true);
      expect(response.providerMessageId).toBe('resend_email_id_999');

      const sentBody = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
      expect(sentBody.attachments).toEqual([
        {
          filename: 'invoice_receipt.pdf',
          content: pdfContent.toString('base64'),
        },
      ]);
    });
  });

  describe('End-to-End communicationService.sendMessage() with Attachment', () => {
    it('dispatches PDF attachment via resolved provider account and updates delivery audit', async () => {
      // Mock account resolution to Resend email provider
      vi.spyOn(providerVaultService, 'resolveAccount').mockResolvedValueOnce({
        accountId: 'acc_resend_clinic',
        tier: 'tenant_shared',
        channel: 'email',
        providerType: 'resend',
        senderIdentity: 'dr.ahmed@nutrishift.net',
        decryptedConfig: {
          apiKey: 're_key_e2e',
          fromEmail: 'dr.ahmed@nutrishift.net',
          fromName: 'Dr. Ahmed Clinic',
        },
      });

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'resend_e2e_msg_101' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const pdfBuffer = Buffer.from('%PDF-1.4 Comprehensive Assessment');

      const result = await communicationService.sendMessage({
        tenantId: 'clinic_main',
        sourceModule: 'diet-plans',
        recipientId: 'sara@example.com',
        channel: 'email',
        destination: 'sara@example.com',
        subject: 'تقرير الخطة العلاجية والغذائية',
        body: '<p>أهلاً سارة، مرفق التقرير العلاجي الشامل</p>',
        attachments: [
          {
            filename: 'diet_report.pdf',
            mimeType: 'application/pdf',
            content: pdfBuffer,
          },
        ],
      });

      expect(result.status).toBe('dispatched');
      expect(result.channel).toBe('email');
      expect(result.providerType).toBe('resend');

      // Verify audit record was updated to dispatched with provider message ID
      const audit = await communicationMessageRepo.findById(result.messageId);
      expect(audit).not.toBeNull();
      expect(audit?.status).toBe('dispatched');
      expect(audit?.provider_message_id).toBe('resend_e2e_msg_101');
    });
  });
});
