import {
  getPatientProfile,
  resolvePatientByIdentifier,
} from '@/lib/erpnext/services';
import type { PatientDoc } from '@/lib/erpnext/types';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';

export interface PortalActorIdentity {
  readonly patientId: string;
  readonly customerId: string;
  readonly email: string;
  readonly patientProfile: PatientDoc | null;
  readonly planTier: string;
}

/**
 * Shared identity and subscription-tier resolver for HomePage and portal access Route Handlers.
 * Mirrors the email-fallback resolution and resolves the authoritative Customer-owned Subscription
 * tier first (Rule #14).
 */
export async function resolvePortalActorIdentity(
  rawUser: Record<string, unknown> | undefined
): Promise<PortalActorIdentity> {
  const email = typeof rawUser?.email === 'string' ? rawUser.email.trim() : '';
  let patientId =
    (typeof rawUser?.patient_id === 'string' && rawUser.patient_id) ||
    (typeof rawUser?.patientId === 'string' && rawUser.patientId) ||
    '';
  let customerId =
    (typeof rawUser?.customer_id === 'string' && rawUser.customer_id) ||
    (typeof rawUser?.customerId === 'string' && rawUser.customerId) ||
    '';
  const sessionTier = (typeof rawUser?.tier === 'string' && rawUser.tier) || 'free';

  if (email && (!patientId || !customerId)) {
    try {
      const resolved = await resolvePatientByIdentifier(email, { skipCache: true });
      if (!patientId && resolved.patient?.name) {
        patientId = resolved.patient.name;
      }
      if (!customerId) {
        customerId = resolved.patient?.customer || resolved.customer?.name || '';
      }
    } catch (err) {
      console.error('[resolvePortalActorIdentity] Email fallback resolution failed:', err);
    }
  }

  let patientProfile: PatientDoc | null = null;
  if (patientId) {
    patientProfile = await getPatientProfile(patientId);
    customerId = patientProfile?.customer || customerId;
  }

  let planTier = patientProfile?.custom_subscription_tier || sessionTier;
  if (customerId) {
    try {
      const customerSub =
        await erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(customerId);
      if (customerSub && customerSub.tier !== 'free') {
        planTier = customerSub.tier;
      }
    } catch (err) {
      console.warn(
        `[resolvePortalActorIdentity] Subscription tier lookup warning for customer="${customerId}":`,
        err
      );
    }
  }

  return {
    patientId,
    customerId,
    email,
    patientProfile,
    planTier,
  };
}
