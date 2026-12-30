import { beforeEach, describe, expect, it } from 'vitest';
import {
  MissingTemplateVariablesError,
  TemplateNotFoundError,
} from '../../domain/templates/message-template.types';
import {
  MessageTemplateRepository,
  seedInMemorySystemTemplates,
} from '../../infrastructure/templates/message-template.repo';
import { MessageTemplateService } from './message-template.service';

const TENANT_ID = 'tenant_tpl_test';

describe('MessageTemplateService', () => {
  let repo: MessageTemplateRepository;
  let service: MessageTemplateService;

  beforeEach(async () => {
    repo = new MessageTemplateRepository();
    service = new MessageTemplateService(repo);
    await seedInMemorySystemTemplates(TENANT_ID, repo);
  });

  it('renders auth.whatsapp_otp in AR & EN and redacts the live OTP code in auditBody', async () => {
    const ar = await service.renderByKey({
      tenantId: TENANT_ID,
      templateKey: 'auth.whatsapp_otp',
      channel: 'whatsapp',
      locale: 'ar',
      variables: { code: '908172', ttlMinutes: '5' },
    });
    expect(ar.body).toContain('908172');
    expect(ar.auditBody).not.toContain('908172');
    expect(ar.auditBody).toContain('••••••');
    expect(ar.sourceTemplateKey).toBe('auth.whatsapp_otp');
    expect(ar.sourceTemplateVersion).toBe(1);

    const en = await service.renderByKey({
      tenantId: TENANT_ID,
      templateKey: 'auth.whatsapp_otp',
      channel: 'whatsapp',
      locale: 'en',
      variables: { code: '908172', ttlMinutes: '5' },
    });
    expect(en.body).toContain('NutriShift Clinics verification code');
    expect(en.auditBody).not.toContain('908172');
  });

  it('fails loudly on missing template or missing required runtime variable', async () => {
    await expect(
      service.renderByKey({
        tenantId: 'unknown_tenant',
        templateKey: 'auth.whatsapp_otp',
        channel: 'whatsapp',
        locale: 'ar',
        variables: { code: '123456', ttlMinutes: '5' },
      })
    ).rejects.toThrow(TemplateNotFoundError);

    await expect(
      service.renderByKey({
        tenantId: TENANT_ID,
        templateKey: 'billing.payment_receipt',
        channel: 'email',
        locale: 'en',
        variables: { patientName: 'Ali', amount: '100' },
      })
    ).rejects.toThrow(MissingTemplateVariablesError);
  });

  it('prefers active channel override over canonical base body', async () => {
    const existing = await repo.findByKey(TENANT_ID, 'portal.welcome');
    expect(existing).not.toBeNull();
    await repo.upsert(
      TENANT_ID,
      {
        id: existing!.id,
        expectedVersion: existing!.version,
        slug: existing!.slug,
        templateKey: existing!.templateKey,
        ownerModule: existing!.ownerModule,
        direction: existing!.direction,
        titleAr: existing!.titleAr,
        titleEn: existing!.titleEn,
        supportedChannels: existing!.supportedChannels,
        subjectAr: existing!.subjectAr,
        subjectEn: existing!.subjectEn,
        bodyAr: existing!.bodyAr,
        bodyEn: existing!.bodyEn,
        variablesHint: existing!.variablesHint,
        requiredVariables: existing!.requiredVariables,
        channelOverrides: [
          {
            channel: 'whatsapp',
            formatMode: 'plain_text',
            bodyEn: 'Custom WA Welcome for {{patientName}}!',
            bodyAr: 'ترحيب واتساب مخصص لـ {{patientName}}!',
            isActive: true,
          },
        ],
        isActive: true,
      },
      { actorId: 'admin', actorRole: 'admin' }
    );

    const wa = await service.renderByKey({
      tenantId: TENANT_ID,
      templateKey: 'portal.welcome',
      channel: 'whatsapp',
      locale: 'en',
      variables: { patientName: 'Mona' },
    });
    expect(wa.usedOverride).toBe(true);
    expect(wa.body).toBe('Custom WA Welcome for Mona!');
  });
});
