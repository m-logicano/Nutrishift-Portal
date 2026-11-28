import 'server-only';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { STORAGE_COPY } from '@/copy/storage';
import { ConfigurationError } from '@/lib/errors';
import { getPatientProfile } from '@/lib/erpnext/services';
import { sendNotification } from '@/modules/notifications/service';

interface NotificationRecipient {
  readonly email: string;
  readonly patientName: string;
}

async function resolveNotificationRecipient(
  patientId: string
): Promise<NotificationRecipient | null> {
  try {
    const patient = await getPatientProfile(patientId);
    const email = patient?.email?.trim();
    if (!email) {
      return null;
    }
    return {
      email,
      patientName: patient?.patient_name || STORAGE_COPY.ar.notifications.defaultPatientName,
    };
  } catch (err) {
    if (err instanceof ConfigurationError) throw err;
    console.error(`[DietPlanNotification] Failed loading patient profile for patientId="${patientId}":`, err);
    return null;
  }
}

/**
 * Dispatches an email notification when a patient's Diet Plan becomes approved.
 * Missing tenant configuration propagates loudly; transient delivery errors are logged with full context.
 */
export async function dispatchDietPlanNotification(
  patientId: string,
  explicitTenantId?: string
): Promise<boolean> {
  const recipient = await resolveNotificationRecipient(patientId);
  if (!recipient) {
    return false;
  }

  const tenantId = explicitTenantId?.trim() || getRequiredDefaultTenantId();
  try {
    await sendNotification({
      tenantId,
      channel: 'email',
      type: 'diet_plan_ready',
      to: recipient.email,
      patientId,
      templateData: { patientName: recipient.patientName },
    });
    return true;
  } catch (err) {
    if (err instanceof ConfigurationError) throw err;
    console.error(`[DietPlanNotification] Delivery failed for patientId="${patientId}", tenantId="${tenantId}":`, err);
    return false;
  }
}
