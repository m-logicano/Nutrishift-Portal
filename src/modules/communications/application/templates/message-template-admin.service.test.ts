import { beforeEach, describe, expect, it } from 'vitest';
import {
  SystemTemplateProtectedError,
  TemplateConflictError,
  TemplateInUseError,
  TemplateValidationError,
} from '../../domain/templates/message-template.types';
import {
  MessageTemplateRepository,
  seedInMemorySystemTemplates,
} from '../../infrastructure/templates/message-template.repo';
import { TemplateUsageRegistry } from '../../infrastructure/templates/template-usage.registry';
import { MessageTemplateAdminService } from './message-template-admin.service';
import { MessageTemplateService } from './message-template.service';

const TENANT_ID = 'tenant_admin_test';
const ADMIN = { actorId: 'admin@nutrishift.clinic', actorRole: 'admin' };

describe('MessageTemplateAdminService', () => {
  let repo: MessageTemplateRepository;
  let usageRegistry: TemplateUsageRegistry;
  let adminService: MessageTemplateAdminService;

  beforeEach(async () => {
    repo = new MessageTemplateRepository();
    usageRegistry = new TemplateUsageRegistry();
    const reader = new MessageTemplateService(repo);
    adminService = new MessageTemplateAdminService(repo, reader, usageRegistry);
    await seedInMemorySystemTemplates(TENANT_ID, repo);
  });

  it('protects system templates from archiving, renaming, or removing required variables', async () => {
    const otp = (await repo.findByKey(TENANT_ID, 'auth.whatsapp_otp'))!;

    await expect(
      adminService.archiveCustomTemplate(TENANT_ID, otp.id, ADMIN)
    ).rejects.toThrow(SystemTemplateProtectedError);

    await expect(
      adminService.saveTemplate(
        TENANT_ID,
        {
          id: otp.id,
          expectedVersion: otp.version,
          slug: 'renamed-otp-slug',
          templateKey: otp.templateKey,
          ownerModule: otp.ownerModule,
          direction: otp.direction,
          titleAr: otp.titleAr,
          titleEn: otp.titleEn,
          supportedChannels: otp.supportedChannels,
          bodyAr: otp.bodyAr,
          bodyEn: otp.bodyEn,
          variablesHint: otp.variablesHint,
          requiredVariables: otp.requiredVariables,
          channelOverrides: [],
          isActive: true,
        },
        ADMIN
      )
    ).rejects.toThrow(SystemTemplateProtectedError);

    await expect(
      adminService.saveTemplate(
        TENANT_ID,
        {
          id: otp.id,
          expectedVersion: otp.version,
          slug: otp.slug,
          templateKey: otp.templateKey,
          ownerModule: otp.ownerModule,
          direction: otp.direction,
          titleAr: otp.titleAr,
          titleEn: otp.titleEn,
          supportedChannels: otp.supportedChannels,
          bodyAr: 'بدون رمز تحقق ({{ttlMinutes}})',
          bodyEn: otp.bodyEn,
          variablesHint: otp.variablesHint,
          requiredVariables: otp.requiredVariables,
          channelOverrides: [],
          isActive: true,
        },
        ADMIN
      )
    ).rejects.toThrow(TemplateValidationError);
  });

  it('records revisions, detects optimistic lock conflicts, restores v1, and resets to default', async () => {
    const welcome = (await repo.findByKey(TENANT_ID, 'portal.welcome'))!;

    const v2 = await adminService.saveTemplate(
      TENANT_ID,
      {
        id: welcome.id,
        expectedVersion: welcome.version,
        slug: welcome.slug,
        templateKey: welcome.templateKey,
        ownerModule: welcome.ownerModule,
        direction: welcome.direction,
        titleAr: welcome.titleAr,
        titleEn: welcome.titleEn,
        supportedChannels: welcome.supportedChannels,
        subjectAr: welcome.subjectAr,
        subjectEn: welcome.subjectEn,
        bodyAr: 'أهلاً بك يا {{patientName}} — نسخة محدثة',
        bodyEn: 'Welcome {{patientName}} — updated copy',
        variablesHint: welcome.variablesHint,
        requiredVariables: welcome.requiredVariables,
        channelOverrides: [],
        isActive: true,
        changeReason: 'Updated greeting',
      },
      ADMIN
    );
    expect(v2.version).toBe(2);

    await expect(
      adminService.saveTemplate(
        TENANT_ID,
        {
          id: welcome.id,
          expectedVersion: 1, // stale version
          slug: welcome.slug,
          templateKey: welcome.templateKey,
          ownerModule: welcome.ownerModule,
          direction: welcome.direction,
          titleAr: welcome.titleAr,
          titleEn: welcome.titleEn,
          supportedChannels: welcome.supportedChannels,
          bodyAr: welcome.bodyAr,
          bodyEn: welcome.bodyEn,
          variablesHint: welcome.variablesHint,
          requiredVariables: welcome.requiredVariables,
          channelOverrides: [],
          isActive: true,
        },
        ADMIN
      )
    ).rejects.toThrow(TemplateConflictError);

    const restored = await adminService.restoreRevision(TENANT_ID, welcome.id, 1, ADMIN);
    expect(restored.version).toBe(3);
    expect(restored.bodyEn).toBe(welcome.bodyEn);

    const reset = await adminService.resetSystemTemplateToDefault(TENANT_ID, welcome.id, ADMIN);
    expect(reset.version).toBe(4);
    expect(reset.bodyEn).toContain('Welcome to the NutriShift Clinical Patient Portal');

    const revisions = await adminService.listRevisions(TENANT_ID, welcome.id);
    expect(revisions.map((r) => r.version)).toEqual([4, 3, 2, 1]);
  });

  it('blocks archiving custom template when active usage provider reports reference', async () => {
    const custom = await adminService.saveTemplate(
      TENANT_ID,
      {
        slug: 'custom-promo',
        ownerModule: 'marketing',
        direction: 'outbound_clinic_to_patient',
        titleAr: 'عرض خاص',
        titleEn: 'Special Promo',
        supportedChannels: ['whatsapp'],
        bodyAr: 'عرض خاص لـ {{patientName}}',
        bodyEn: 'Special promo for {{patientName}}',
        variablesHint: ['patientName'],
        requiredVariables: ['patientName'],
        channelOverrides: [],
        isActive: true,
      },
      ADMIN
    );

    usageRegistry.register({
      providerId: 'mock_workflows',
      async findUsages(_tenantId, tpl) {
        if (tpl.id === custom.id) {
          return [{ sourceType: 'workflow', id: 'wf_1', name: 'Promo Flow', isActive: true }];
        }
        return [];
      },
    });

    await expect(
      adminService.archiveCustomTemplate(TENANT_ID, custom.id, ADMIN)
    ).rejects.toThrow(TemplateInUseError);
  });
});
