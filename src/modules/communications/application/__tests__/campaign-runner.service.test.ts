import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  getCampaignMock,
  getRecipientsMock,
  updateCampaignStatusMock,
  updateRecipientStatusMock,
} = vi.hoisted(() => ({
  getCampaignMock: vi.fn(),
  getRecipientsMock: vi.fn(),
  updateCampaignStatusMock: vi.fn(),
  updateRecipientStatusMock: vi.fn(),
}));

vi.mock('../../infrastructure/campaign.repo', () => ({
  campaignRepo: {
    getCampaign: getCampaignMock,
    getRecipients: getRecipientsMock,
    updateCampaignStatus: updateCampaignStatusMock,
    updateRecipientStatus: updateRecipientStatusMock,
  },
}));

vi.mock('../communication.service', () => ({
  communicationService: {
    sendMessage: vi.fn(),
  },
}));

vi.mock('../templates/message-template.service', () => ({
  messageTemplateService: {
    findByIdOrSlug: vi.fn(),
    renderByIdOrSlug: vi.fn(),
  },
}));

import { CampaignRunnerService } from '../campaign-runner.service';

describe('CampaignRunnerService (Stage 2 unified templates)', () => {
  const runner = new CampaignRunnerService();

  beforeEach(() => {
    vi.clearAllMocks();
    updateCampaignStatusMock.mockResolvedValue(undefined);
    updateRecipientStatusMock.mockResolvedValue(undefined);
  });

  it('renders unified template per recipient with subject, auditBody, provenance, and metaHsm', async () => {
    getCampaignMock.mockResolvedValue({
      id: 'cmp_1',
      tenant_id: 'nutrishift',
      channel: 'email',
      template_id: 'mtpl_promo1',
      sent_count: 0,
      failed_count: 0,
    });
    getRecipientsMock.mockResolvedValue([
      { id: 'rec_1', recipient_id: 'P-1', destination: 'ahmed@example.com' },
      { id: 'rec_2', recipient_id: 'P-2', destination: 'sara@example.com' },
    ]);

    const templatePort = {
      findByIdOrSlug: vi.fn().mockResolvedValue({ id: 'mtpl_promo1' }),
      renderByIdOrSlug: vi.fn().mockImplementation(async ({ variables }) => ({
        subject: `Special Offer for ${variables.patientName}`,
        body: `<p>Hello ${variables.patientName} (${variables.offerCode})</p>`,
        auditBody: `Hello ${variables.patientName} (${variables.offerCode})`,
        sourceTemplateId: 'mtpl_promo1',
        sourceTemplateKey: 'campaign.spring_offer',
        sourceTemplateVersion: 4,
        metaHsm: {
          templateName: 'spring_offer_v4',
          languageCode: 'en',
          positionalParams: [variables.patientName],
        },
      })),
    };
    const commService = {
      sendMessage: vi
        .fn()
        .mockResolvedValueOnce({ messageId: 'msg_1' })
        .mockResolvedValueOnce({ messageId: 'msg_2' }),
    };

    const result = await runner.executeCampaign('cmp_1', '', {
      batchSize: 10,
      delayBetweenBatchesMs: 0,
      locale: 'en',
      templateVariables: { offerCode: 'SPRING20' },
      recipientNames: new Map([
        ['ahmed@example.com', 'Ahmed'],
        ['sara@example.com', 'Sara'],
      ]),
      templatePort,
      commService,
    });

    expect(result).toEqual({ sentCount: 2, failedCount: 0 });
    expect(templatePort.findByIdOrSlug).toHaveBeenCalledWith('nutrishift', 'mtpl_promo1');
    expect(templatePort.renderByIdOrSlug).toHaveBeenCalledTimes(2);

    expect(commService.sendMessage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        sourceModule: 'campaigns',
        correlationId: 'cmp_1',
        destination: 'ahmed@example.com',
        subject: 'Special Offer for Ahmed',
        body: '<p>Hello Ahmed (SPRING20)</p>',
        auditBody: 'Hello Ahmed (SPRING20)',
        sourceTemplateId: 'mtpl_promo1',
        sourceTemplateKey: 'campaign.spring_offer',
        sourceTemplateVersion: 4,
        metaHsm: {
          templateName: 'spring_offer_v4',
          languageCode: 'en',
          positionalParams: ['Ahmed'],
        },
      })
    );
    expect(commService.sendMessage).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        destination: 'sara@example.com',
        subject: 'Special Offer for Sara',
        body: '<p>Hello Sara (SPRING20)</p>',
      })
    );
    expect(updateCampaignStatusMock).toHaveBeenLastCalledWith('cmp_1', 'completed', {
      sentCount: 2,
      failedCount: 0,
    });
  });

  it('interpolates custom ad-hoc campaign messages per recipient and records failed dispatches', async () => {
    getCampaignMock.mockResolvedValue({
      id: 'cmp_2',
      tenant_id: 'nutrishift',
      channel: 'whatsapp',
      template_id: 'tpl_custom',
      sent_count: 0,
      failed_count: 0,
    });
    getRecipientsMock.mockResolvedValue([
      { id: 'rec_1', recipient_id: 'P-1', destination: '+201001112233' },
      { id: 'rec_2', recipient_id: 'P-2', destination: '+201009998877' },
    ]);

    const templatePort = {
      findByIdOrSlug: vi.fn(),
      renderByIdOrSlug: vi.fn(),
    };
    const commService = {
      sendMessage: vi
        .fn()
        .mockResolvedValueOnce({ messageId: 'msg_ok' })
        .mockRejectedValueOnce(new Error('Provider rate limit')),
    };

    const result = await runner.executeCampaign('cmp_2', 'أهلاً {{patientName}}', {
      batchSize: 10,
      delayBetweenBatchesMs: 0,
      recipientNames: new Map([
        ['+201001112233', 'مريم'],
        ['+201009998877', 'كريم'],
      ]),
      templatePort,
      commService,
    });

    expect(templatePort.findByIdOrSlug).not.toHaveBeenCalled();
    expect(result).toEqual({ sentCount: 1, failedCount: 1 });
    expect(commService.sendMessage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        body: 'أهلاً مريم',
        sourceTemplateId: null,
        sourceTemplateKey: null,
        sourceTemplateVersion: null,
      })
    );
    expect(updateRecipientStatusMock).toHaveBeenCalledWith('rec_1', 'sent', 'msg_ok');
    expect(updateRecipientStatusMock).toHaveBeenCalledWith('rec_2', 'failed');
  });
});
