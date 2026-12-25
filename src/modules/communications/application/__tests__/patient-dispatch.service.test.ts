import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPatientProfile: vi.fn(),
  createNotification: vi.fn(),
  sendMessage: vi.fn(),
  findTelegram: vi.fn(),
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
}));

vi.mock('@/modules/notifications/application/in-app-feed.service', () => ({
  inAppFeedService: { createNotification: mocks.createNotification },
}));

vi.mock('../communication.service', () => ({
  communicationService: { sendMessage: mocks.sendMessage },
}));

vi.mock('../../infrastructure/telegram-link.repo', () => ({
  telegramLinkRepo: { findByPatient: mocks.findTelegram },
}));

import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { communicationMessageRepo } from '../../infrastructure/communication-message.repo';
import {
  InvalidChannelDestinationError,
  PatientDispatchService,
} from '../patient-dispatch.service';

describe('PatientDispatchService', () => {
  const service = new PatientDispatchService();

  beforeEach(() => {
    vi.clearAllMocks();
    communicationMessageRepo.clear();
  });

  it('routes in_app directly via inAppFeedService and writes outbound audit row without crashing provider vault', async () => {
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Mona',
      mobile: '',
      email: '',
    });
    mocks.createNotification.mockResolvedValue({ id: 'n1' });

    const res = await service.sendToPatient({
      tenantId: 't1',
      patientId: 'PAT-1',
      channel: 'in_app',
      subject: 'Welcome',
      body: 'Hello Mona!',
      sourceModule: 'chat',
    });

    expect(res.providerType).toBe('internal_in_app');
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
    expect(mocks.sendMessage).not.toHaveBeenCalled();

    const stored = await communicationMessageRepo.findByRecipient('PAT-1');
    expect(stored).toHaveLength(1);
    expect(stored[0].direction).toBe('outbound');
    expect(stored[0].channel).toBe('in_app');
  });

  it('fails loudly when attempting to email a patient with a synthetic email address', async () => {
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-2',
      patient_name: 'Omar',
      mobile: '+201001234567',
      email: `omar${ASSESSMENT_CONFIG.syntheticEmailDomain}`,
    });

    await expect(
      service.sendToPatient({
        tenantId: 't1',
        patientId: 'PAT-2',
        channel: 'email',
        body: 'Test',
        sourceModule: 'chat',
      })
    ).rejects.toThrow(InvalidChannelDestinationError);
  });

  it('fails loudly when attempting to send Telegram to an unlinked patient', async () => {
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-3',
      patient_name: 'Nora',
      mobile: '+201001234567',
      email: 'nora@example.com',
    });
    mocks.findTelegram.mockResolvedValue(null);

    await expect(
      service.sendToPatient({
        tenantId: 't1',
        patientId: 'PAT-3',
        channel: 'telegram',
        body: 'Test',
        sourceModule: 'chat',
      })
    ).rejects.toThrow(InvalidChannelDestinationError);
  });
});
