import type { ChannelType } from '../../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';
import type { NotificationEvent } from '../../../../specs/017-omnichannel-notifications/contracts/notification-orchestrator.contract';
import type { UserNotificationPreferenceEntity } from '@/server/db/schema';
import { getClinicNowMinutes } from '@/lib/timezone';

export class PreferenceEngine {
  /**
   * Resolves which channels should be dispatched for a given event and recipient preferences.
   */
  resolveTargetChannels(
    event: NotificationEvent,
    preferences: UserNotificationPreferenceEntity | null
  ): ChannelType[] {
    const selectedChannels = new Set<ChannelType>();

    // 1. In-App is always included by default
    selectedChannels.add('in_app');

    // If caller explicitly requested target channels, honor them
    if (event.targetChannels && event.targetChannels.length > 0) {
      for (const ch of event.targetChannels) {
        selectedChannels.add(ch);
      }
      return Array.from(selectedChannels);
    }

    // If no preferences configured yet, default to In-App + (WhatsApp for High/Urgent)
    if (!preferences) {
      if (event.priority === 'urgent' || event.priority === 'high') {
        selectedChannels.add('whatsapp');
      }
      return Array.from(selectedChannels);
    }

    // 2. Evaluate enabled external channels from user preferences
    const enabledChannels = preferences.enabled_channels as ChannelType[];
    const isQuietTime = this.checkQuietHours(
      preferences.quiet_hours_start,
      preferences.quiet_hours_end
    );

    for (const ch of enabledChannels) {
      if (ch === 'in_app') {
        selectedChannels.add('in_app');
        continue;
      }

      // Urgent priority bypasses quiet hours
      if (isQuietTime && event.priority !== 'urgent') {
        continue; // Suppress non-urgent external messages during quiet hours
      }

      selectedChannels.add(ch);
    }

    return Array.from(selectedChannels);
  }

  private checkQuietHours(start?: string | null, end?: string | null): boolean {
    if (!start || !end) return false;

    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);

    const startMinutes = (startH || 0) * 60 + (startM || 0);
    const endMinutes = (endH || 0) * 60 + (endM || 0);
    const nowMinutes = getClinicNowMinutes();

    if (startMinutes <= endMinutes) {
      return nowMinutes >= startMinutes && nowMinutes < endMinutes;
    }
    // Overnight quiet hours, e.g. 22:00 to 08:00
    return nowMinutes >= startMinutes || nowMinutes < endMinutes;
  }
}

export const preferenceEngine = new PreferenceEngine();
