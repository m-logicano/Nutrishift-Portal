import { describe, it, expect } from 'vitest';
import { preferenceEngine } from '@/modules/notifications/domain/preference-engine';
import type { NotificationEvent } from '../../../specs/017-omnichannel-notifications/contracts/notification-orchestrator.contract';

describe('Preference Engine Channel Resolution', () => {
  const baseEvent: NotificationEvent = {
    eventId: 'evt_1',
    tenantId: 'clinic_cairo',
    recipientUserId: 'patient_1',
    category: 'appointment',
    priority: 'normal',
    eventType: 'appointment.reminder',
    title: 'Reminder',
    message: 'Your slot is tomorrow',
    occurredAt: new Date(),
  };

  it('always includes in_app channel by default', () => {
    const channels = preferenceEngine.resolveTargetChannels(baseEvent, null);
    expect(channels).toContain('in_app');
  });

  it('adds whatsapp for high priority events when no preferences configured', () => {
    const highEvent: NotificationEvent = { ...baseEvent, priority: 'high' };
    const channels = preferenceEngine.resolveTargetChannels(highEvent, null);
    expect(channels).toContain('in_app');
    expect(channels).toContain('whatsapp');
  });

  it('honors user preferences and includes enabled channels', () => {
    const preferences = {
      id: 'pref_1',
      tenant_id: 'clinic_cairo',
      user_id: 'patient_1',
      category: 'appointment' as const,
      enabled_channels: ['in_app', 'sms'] as Array<'in_app' | 'email' | 'sms' | 'whatsapp' | 'push'>,
      quiet_hours_start: null,
      quiet_hours_end: null,
    };

    const channels = preferenceEngine.resolveTargetChannels(baseEvent, preferences);
    expect(channels).toContain('in_app');
    expect(channels).toContain('sms');
    expect(channels).not.toContain('whatsapp');
  });
});
