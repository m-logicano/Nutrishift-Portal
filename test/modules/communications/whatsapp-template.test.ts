import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  extractTemplateVariableKeys,
  WhatsAppHsmTemplateSchema,
} from '@/modules/communications/domain/whatsapp-template.types';
import { WhatsAppTemplateService } from '@/modules/communications/application/whatsapp-template.service';
import type { MetaWhatsAppConfig } from '@/modules/communications/domain/provider-account.types';

describe('Meta WhatsApp HSM Template Catalog Sync (Phase 11 / Priority 2)', () => {
  describe('extractTemplateVariableKeys()', () => {
    it('extracts positional numbers from template variable tags', () => {
      const text = 'مرحباً {{1}}، موعدك مع {{2}} يوم {{3}} الساعة {{4}}. كود التأكيد: {{5}}';
      const keys = extractTemplateVariableKeys(text);
      expect(keys).toEqual(['1', '2', '3', '4', '5']);
    });

    it('deduplicates recurring variable placeholders and sorts numerically', () => {
      const text = 'عزيزي {{2}}، تذكر أن موعدك هو {{1}}، وسننتظرك يا {{2}}!';
      const keys = extractTemplateVariableKeys(text);
      expect(keys).toEqual(['1', '2']);
    });

    it('returns an empty array when no variables are present or text is empty', () => {
      expect(extractTemplateVariableKeys('نص بسيط بدون متغيرات')).toEqual([]);
      expect(extractTemplateVariableKeys('')).toEqual([]);
      expect(extractTemplateVariableKeys(undefined)).toEqual([]);
    });
  });

  describe('WhatsAppTemplateService', () => {
    const service = new WhatsAppTemplateService();
    const mockConfig: MetaWhatsAppConfig = {
      accessToken: 'EAAG_test_token_123',
      phoneNumberId: 'phone_id_999',
      wabaId: 'waba_id_888',
      apiVersion: 'v21.0',
    };

    beforeEach(() => {
      vi.restoreAllMocks();
    });

    afterEach(async () => {
      await service.invalidateCache(mockConfig.wabaId);
    });

    it('fetches approved templates from Meta Graph API and parses variables', async () => {
      const mockApiResponse = {
        data: [
          {
            id: 'tmpl_001',
            name: 'diet_plan_ready',
            status: 'APPROVED',
            category: 'UTILITY',
            language: 'ar',
            components: [
              {
                type: 'BODY',
                text: 'أهلاً بك يا {{1}}، خطتك الغذائية للأسبوع {{2}} جاهزة للتحميل.',
              },
            ],
          },
          {
            id: 'tmpl_002',
            name: 'promo_blast_rejected',
            status: 'REJECTED',
            category: 'MARKETING',
            language: 'ar',
            components: [
              {
                type: 'BODY',
                text: 'خصم خاص!',
              },
            ],
          },
        ],
      };

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(mockApiResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const approved = await service.getApprovedTemplates(mockConfig, { forceRefresh: true });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      // Filtered to only APPROVED templates
      expect(approved.length).toBe(1);
      expect(approved[0].id).toBe('tmpl_001');
      expect(approved[0].name).toBe('diet_plan_ready');
      expect(approved[0].status).toBe('APPROVED');
      expect(approved[0].extractedVariables).toEqual(['1', '2']);
      expect(approved[0].bodyText).toContain('خطتك الغذائية');

      // Validates against Zod schema
      expect(() => WhatsAppHsmTemplateSchema.parse(approved[0])).not.toThrow();
    });

    it('fails loudly when Meta Graph API returns an HTTP error', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'Invalid OAuth access token' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      await expect(
        service.getApprovedTemplates(mockConfig, { forceRefresh: true })
      ).rejects.toThrow('Meta WhatsApp Template Fetch Failed (HTTP 401)');
    });
  });
});
