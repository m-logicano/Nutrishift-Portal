import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AssessmentSettingsService } from '../assessment-settings.service';
import type { MariaDbAssessmentFormCatalogRepository } from '../../infrastructure/repositories/assessment-form-catalog.repo';
import type { MariaDbAssessmentAssignmentRuleRepository } from '../../infrastructure/repositories/assessment-assignment-rule.repo';
import type {
  AssessmentFormDefinition,
  AssessmentAssignmentRule,
} from '../../domain/assessment.types';

describe('US3: AssessmentSettingsService Unit Tests (T024)', () => {
  let mockCatalogRepo: Partial<MariaDbAssessmentFormCatalogRepository>;
  let mockRuleRepo: Partial<MariaDbAssessmentAssignmentRuleRepository>;
  let service: AssessmentSettingsService;

  beforeEach(() => {
    mockCatalogRepo = {
      listAll: vi.fn().mockResolvedValue([]),
      findByFormId: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockImplementation(async (f) => ({ ...f, createdAt: '2026-11-12', updatedAt: '2026-11-12' })),
      setActive: vi.fn().mockImplementation(async (id, active) => ({ formId: id, isActive: active } as unknown as AssessmentFormDefinition)),
      seedIgnore: vi.fn().mockResolvedValue(2),
    };

    mockRuleRepo = {
      listAll: vi.fn().mockResolvedValue([]),
      findById: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockImplementation(async (r) => ({ ...r, createdAt: '2026-11-12', updatedAt: '2026-11-12' })),
      setActive: vi.fn().mockImplementation(async (id, active) => ({ id, isActive: active } as unknown as AssessmentAssignmentRule)),
      deleteById: vi.fn().mockResolvedValue(undefined),
      seedIgnore: vi.fn().mockResolvedValue(4),
    };

    service = new AssessmentSettingsService({
      catalogRepo: mockCatalogRepo as MariaDbAssessmentFormCatalogRepository,
      ruleRepo: mockRuleRepo as MariaDbAssessmentAssignmentRuleRepository,
    });
  });

  it('rejects external forms with malformed or missing http/https URL', async () => {
    await expect(
      service.saveForm(
        {
          formId: 'invalid_form',
          formKind: 'external',
          titleAr: 'استمارة خطأ',
          titleEn: 'Bad Form',
          platform: 'fillout',
          baseUrl: 'ftp://not-allowed.com',
        },
        'tester@nutrishift.com'
      )
    ).rejects.toThrow();
  });

  it('validates and saves valid external form to catalog repository', async () => {
    const saved = await service.saveForm(
      {
        formId: 'form_healthy_habit',
        formKind: 'external',
        titleAr: 'تقييم العادات الصحية',
        titleEn: 'Healthy Habits Intake',
        platform: 'fillout',
        baseUrl: 'https://forms.fillout.com/t/sample123',
      },
      'admin@nutrishift.com'
    );

    expect(saved.formId).toBe('form_healthy_habit');
    expect(saved.platform).toBe('fillout');
    expect(mockCatalogRepo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        formId: 'form_healthy_habit',
        platform: 'fillout',
        updatedBy: 'admin@nutrishift.com',
      })
    );
  });

  it('rejects assignment rules pointing to non-existent formId', async () => {
    vi.mocked(mockCatalogRepo.findByFormId!).mockResolvedValue(null);

    await expect(
      service.saveRule(
        {
          formId: 'ghost_form',
          ruleName: 'قاعدة فاشلة',
          assignmentMode: 'auto_on_booking',
          matchScope: 'all_appointments',
        },
        'admin@nutrishift.com'
      )
    ).rejects.toThrow(/does not exist/);
  });

  it('saves assignment rule when target form exists in catalog', async () => {
    vi.mocked(mockCatalogRepo.findByFormId!).mockResolvedValue({
      formId: 'form_healthy_habit',
    } as unknown as AssessmentFormDefinition);

    const rule = await service.saveRule(
      {
        formId: 'form_healthy_habit',
        ruleName: 'قاعدة الاستشارات',
        assignmentMode: 'auto_on_booking',
        matchScope: 'service_type',
        matchValue: 'consultation',
        priority: 10,
      },
      'admin@nutrishift.com'
    );

    expect(rule.formId).toBe('form_healthy_habit');
    expect(rule.priority).toBe(10);
    expect(mockRuleRepo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        formId: 'form_healthy_habit',
        matchScope: 'service_type',
        matchValue: 'consultation',
      })
    );
  });

  it('persists defaultTemplateId without silently dropping it and normalizes blank values to null', async () => {
    const saved = await service.saveForm(
      {
        formId: 'form_with_template',
        formKind: 'external',
        titleAr: 'استمارة مرتبطة بقالب',
        titleEn: 'Template-linked Form',
        platform: 'fillout',
        baseUrl: 'https://forms.fillout.com/t/linked123',
        defaultTemplateId: '  mtpl_custom_99  ',
      },
      'admin@nutrishift.com'
    );

    expect(saved.defaultTemplateId).toBe('mtpl_custom_99');
    expect(mockCatalogRepo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        formId: 'form_with_template',
        defaultTemplateId: 'mtpl_custom_99',
      })
    );

    const savedCleared = await service.saveForm(
      {
        formId: 'form_without_template',
        formKind: 'external',
        titleAr: 'استمارة بدون قالب',
        titleEn: 'Default Template Form',
        platform: 'fillout',
        baseUrl: 'https://forms.fillout.com/t/default123',
        defaultTemplateId: '   ',
      },
      'admin@nutrishift.com'
    );

    expect(savedCleared.defaultTemplateId).toBeNull();
    expect(mockCatalogRepo.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        formId: 'form_without_template',
        defaultTemplateId: null,
      })
    );
  });

  it('seedPlatformDefaults triggers seeding for both forms and rules', async () => {
    const result = await service.seedPlatformDefaults();
    expect(result.formsSeeded).toBe(2);
    expect(result.rulesSeeded).toBe(4);
    expect(mockCatalogRepo.seedIgnore).toHaveBeenCalled();
    expect(mockRuleRepo.seedIgnore).toHaveBeenCalled();
  });
});
