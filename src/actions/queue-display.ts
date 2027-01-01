'use server';

import {
  getClinicDefaults,
  updateClinicDefaults,
  type PublicQueueDisplaySettings,
} from '@/modules/admin/clinic-settings';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';

/**
 * Updates public queue display settings, announcements marquee, and Visits-Queue-Public-View notes.
 */
export async function updatePublicQueueDisplaySettingsAction(
  settings: Partial<PublicQueueDisplaySettings>
) {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);
    const defaults = await getClinicDefaults();
    const currentSettings = defaults.publicQueueDisplaySettings;

    const mergedSettings: PublicQueueDisplaySettings = {
      ...currentSettings,
      ...settings,
      announcements: settings.announcements ?? currentSettings.announcements,
      publicViewNotes: settings.publicViewNotes ?? currentSettings.publicViewNotes,
    };

    const res = await updateClinicDefaults(
      {
        publicQueueDisplaySettings: mergedSettings,
      },
      {
        email: staff.email,
        role: staff.staffRole,
      }
    );

    return { success: true, settings: res.publicQueueDisplaySettings };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'فشل تحديث إعدادات وتنبيهات شاشة الانتظار';
    return { success: false, error: errorMsg };
  }
}
