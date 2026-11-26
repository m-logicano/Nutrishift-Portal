import { describe, expect, it, vi } from 'vitest';
import type { IInvestigationCatalogRepository } from '../../domain/ports/catalog.repo.port';
import type { IInvestigationOrderRepository } from '../../domain/ports/order.repo.port';
import type { InvestigationCatalogItem, InvestigationPanelTemplate } from '../../domain/catalog.types';
import type { InvestigationOrder } from '../../domain/order.types';
import {
  buildPrintableOrderRequisition,
  createInvestigationOrder,
} from '../create-order.use-case';
import { ScopedUploadTokenService } from '@/modules/upload-tokens/application/scoped-upload-token.service';
import type { IUploadTokenStore } from '@/modules/upload-tokens/infrastructure/redis-upload-token.repo';
import type { ScopedUploadTokenPayload } from '@/modules/upload-tokens/domain/upload-token.types';

const sampleLabItem: InvestigationCatalogItem = {
  id: 'cat-glucose',
  tenantId: 'default',
  categoryId: 'cat-metabolic',
  code: 'fasting_glucose',
  domain: 'laboratory',
  resultStructure: 'single',
  nameEn: 'Fasting Blood Glucose',
  nameAr: 'سكر صائم',
  shortCode: 'FBG',
  erpnextTemplateDoctype: 'Lab Test Template',
  erpnextTemplateName: 'Fasting Glucose',
  prepInstructionsEn: 'Fast 8-12 hours.',
  prepInstructionsAr: 'صيام 8-12 ساعة.',
  popularityScore: 1,
  isActive: true,
  analytes: [],
};

const sampleImagingItem: InvestigationCatalogItem = {
  ...sampleLabItem,
  id: 'cat-us',
  code: 'abd_us',
  domain: 'imaging',
  resultStructure: 'descriptive',
  nameEn: 'Abdomen Ultrasound',
  nameAr: 'سونار بطن',
  prepInstructionsEn: 'Fast 6 hours.',
  prepInstructionsAr: 'صيام 6 ساعات.',
};

const samplePanel: InvestigationPanelTemplate = {
  id: 'panel-1',
  tenantId: 'default',
  code: 'metabolic',
  scope: 'clinic_global',
  ownerPractitionerId: null,
  nameEn: 'Metabolic Panel',
  nameAr: 'باقة التمثيل الغذائي',
  descriptionEn: null,
  descriptionAr: null,
  specialty: 'Nutrition',
  catalogItemIds: ['cat-glucose', 'cat-us'],
  isActive: true,
};

describe('createInvestigationOrder & ScopedUploadPortal contract', () => {
  it('expands multi-domain panels, aggregates prep instructions, emits event, and mints zero-PII upload link', async () => {
    const tokenStoreMap = new Map<string, ScopedUploadTokenPayload>();
    const store: IUploadTokenStore = {
      async save(payload) {
        tokenStoreMap.set(payload.tokenHash, payload);
      },
      async findByHash(tokenHash) {
        return tokenStoreMap.get(tokenHash) ?? null;
      },
      async consumeSlot(tokenHash) {
        const current = tokenStoreMap.get(tokenHash);
        if (!current) return null;
        const next = { ...current, remainingUploads: current.remainingUploads - 1 };
        tokenStoreMap.set(tokenHash, next);
        return next;
      },
      async revoke(tokenHash) {
        tokenStoreMap.delete(tokenHash);
      },
    };
    const tokenService = new ScopedUploadTokenService(store);

    const catalogRepo: IInvestigationCatalogRepository = {
      listCategories: vi.fn(),
      upsertCategory: vi.fn(),
      listCatalogItems: vi.fn(),
      findCatalogItemsByIds: vi.fn(async (_t, ids) =>
        [sampleLabItem, sampleImagingItem].filter((i) => ids.includes(i.id))
      ),
      findCatalogItemByCode: vi.fn(),
      upsertCatalogItem: vi.fn(),
      incrementPopularity: vi.fn().mockResolvedValue(undefined),
      listAliases: vi.fn(),
      promoteAlias: vi.fn(),
      listPanels: vi.fn(),
      findPanelById: vi.fn(async () => samplePanel),
      upsertPanelTemplate: vi.fn(),
    };

    const orderRepo: IInvestigationOrderRepository = {
      createOrder: vi.fn(async (params): Promise<InvestigationOrder> => ({
        id: '00000000-0000-4000-8000-000000000001',
        tenantId: params.tenantId,
        orderNumber: 'INV-2026-0001',
        patientId: params.input.patientId,
        practitionerId: params.input.practitionerId,
        appointmentId: params.input.appointmentId ?? null,
        panelId: params.input.panelId ?? null,
        urgency: params.input.urgency,
        clinicalNotes: params.input.clinicalNotes ?? null,
        prepSummaryEn: params.prepSummaries.en,
        prepSummaryAr: params.prepSummaries.ar,
        status: 'awaiting_document',
        version: 1,
        items: params.resolvedItems.map((item: typeof params.resolvedItems[number], idx: number) => ({
          id: `00000000-0000-4000-8000-00000000010${idx + 1}`,
          orderId: '00000000-0000-4000-8000-000000000001',
          ...item,
          status: 'pending',
        })),
        createdBy: params.actorId,
        createdAt: '2026-11-25 12:00:00',
        updatedAt: '2026-11-25 12:00:00',
      })),
      findById: vi.fn(),
      listByPatient: vi.fn(),
      listQueue: vi.fn(),
      transitionStatusWithOptimisticLock: vi.fn(),
    };

    const publishEvent = vi.fn().mockResolvedValue(['wf-1']);
    const audit = vi.fn().mockResolvedValue(undefined);

    const result = await createInvestigationOrder(
      'default',
      {
        patientId: 'PAT-001',
        practitionerId: 'DOC-001',
        panelId: 'panel-1',
        catalogItemIds: ['cat-glucose'],
        urgency: 'urgent',
        dispatchPatientUploadLink: true,
      },
      { userId: 'DOC-001', email: 'doc@clinic.com', role: 'dietitian' },
      {
        catalogRepo,
        orderRepo,
        tokenService,
        publishEvent,
        fetchPatientName: async () => 'Sara Ahmed Hassan',
        audit,
      }
    );

    expect(result.order.items).toHaveLength(2);
    expect(result.order.prepSummaryAr).toContain('صيام 8-12 ساعة.');
    expect(result.order.prepSummaryAr).toContain('صيام 6 ساعات.');
    expect(result.uploadPortalUrl).toMatch(/^\/upload\/[A-Za-z0-9_-]+$/);
    expect(publishEvent).toHaveBeenCalledWith(
      'investigations.order_created',
      expect.objectContaining({ orderNumber: 'INV-2026-0001' }),
      'default'
    );

    // Verify minted token exposes zero full-name / PII
    const rawToken = decodeURIComponent(result.uploadPortalUrl!.replace('/upload/', ''));
    const validated = await tokenService.validateToken(rawToken);
    expect(validated.displayFirstName).toBe('Sara');
    expect(JSON.stringify(validated)).not.toContain('Ahmed Hassan');

    const reqDto = buildPrintableOrderRequisition({
      order: result.order,
      patientName: 'Sara Ahmed Hassan',
      practitionerName: 'Dr. Omar',
      uploadQrUrl: `https://portal.clinic.com${result.uploadPortalUrl}`,
    });
    expect(reqDto.groupedItems.laboratory).toHaveLength(1);
    expect(reqDto.groupedItems.imaging).toHaveLength(1);
    expect(reqDto.preparationInstructionsEn).toHaveLength(2);
  });
});
