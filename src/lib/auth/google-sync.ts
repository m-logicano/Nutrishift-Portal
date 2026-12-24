import 'server-only';
import { NutriUser, UserRole, UserKind, StaffRole, PatientTier } from './types';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import { ERPNextCustomerGateway } from '@/modules/patients/infrastructure/erpnext-customer.gateway';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { checkERPNextStaffRole } from './erpnext-login';
import { erpnextUserAdminGateway } from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';

/**
 * Raised when a deactivated portal account attempts to authenticate via Google OAuth.
 */
export class PortalAccountDisabledError extends Error {
  readonly code = 'ACCOUNT_DISABLED' as const;
  constructor() {
    super('ACCOUNT_DISABLED');
    this.name = 'PortalAccountDisabledError';
  }
}

export interface GoogleProfile {
  email: string;
  name: string;
  picture?: string;
  sub?: string;
}

/**
 * Verifies a Google ID token or OAuth2 access token with Google's servers.
 * Does not require client_secret.
 */
export async function verifyGoogleToken(token: string): Promise<GoogleProfile | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  try {
    let payload: Record<string, unknown> | null = null;

    // Check if it's a signed JWT (ID token with dots)
    if (cleanToken.includes('.')) {
      const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(cleanToken)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        payload = (await res.json()) as Record<string, unknown>;
      }
    }

    // Fallback: Check as OAuth access token via userinfo endpoint
    if (!payload || !payload.email) {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${cleanToken}` },
        cache: 'no-store',
      });
      if (res.ok) {
        payload = (await res.json()) as Record<string, unknown>;
      }
    }

    if (!payload || !payload.email) {
      console.warn('[Google Verification] No valid email in Google response');
      return null;
    }

    // Ensure email is verified by Google
    if (payload.email_verified !== 'true' && payload.email_verified !== true) {
      console.warn('[Google Verification] Email is not verified by Google');
      return null;
    }

    return {
      email: (payload.email as string).trim().toLowerCase(),
      name: (payload.name as string) || (payload.email as string).split('@')[0],
      picture: (payload.picture as string) || undefined,
      sub: (payload.sub as string) || undefined,
    };
  } catch (err) {
    console.error('[Google Verification] Error verifying token:', err);
    return null;
  }
}

/**
 * Synchronizes a Google-authenticated user directly with ERPNext (Customer & Patient)
 * and provisions the user in Ghost CMS.
 */
export async function syncGoogleUserToERPAndGhost(profile: {
  email: string;
  name?: string;
}): Promise<NutriUser> {
  const cleanEmail = profile.email.toLowerCase().trim();
  const cleanName = profile.name?.trim() || cleanEmail.split('@')[0];

  // 1. Sync with ERPNext (Source of Truth - Customer only; Patient is decoupled)
  const { customer: existingCustomer, patient } = await resolvePatientByIdentifier(cleanEmail, { skipCache: true });
  let customer = existingCustomer;

  if (!customer) {
    const customerGateway = new ERPNextCustomerGateway();
    try {
      customer = await customerGateway.createCustomer({
        customer_name: cleanName,
        email_id: cleanEmail,
      });
    } catch (err) {
      console.warn('[Google Sync] Customer creation notice, attempting fallback lookup:', err);
      customer = await customerGateway.findCustomerByIdentifier(cleanEmail, { skipCache: true });
    }
  }

  // 2. Sync with Ghost CMS in background
  let ghostMemberId = '';
  try {
    const ghostMember = await findOrCreateGhostMember({
      email: cleanEmail,
      name: cleanName,
      note: `Synced from Nutrishift Portal. ERP Customer: ${customer?.name || 'Unassigned'}${patient ? `, Patient: ${patient.name}` : ''}`,
      labels: ['Portal-User', 'Google-Auth'],
    });
    ghostMemberId = ghostMember?.id || '';
  } catch (err) {
    console.warn('[Google Sync] Non-blocking Ghost member sync notice:', err);
  }

  // 3. Resolve Staff / Admin Role in ERPNext
  let isStaff = false;
  let staffRole: StaffRole | undefined;

  const staffFromERP = await checkERPNextStaffRole(cleanEmail);
  if (staffFromERP) {
    isStaff = true;
    staffRole = staffFromERP;
  }

  // Block disabled non-staff patient/customer/user accounts from signing in via Google OAuth
  if (!isStaff) {
    const patientDisabled = (patient?.status || '').trim().toLowerCase() === 'disabled';
    const customerDisabled = !patient && (customer?.disabled === 1 || customer?.disabled === true);
    let userDisabled = false;
    try {
      const frappeUser = await erpnextUserAdminGateway.getUserWithRoles(cleanEmail);
      if (frappeUser && !frappeUser.enabled) {
        userDisabled = true;
      }
    } catch (err) {
      console.warn('[Google Sync] Frappe user status check notice:', err);
    }
    if (patientDisabled || customerDisabled || userDisabled) {
      throw new PortalAccountDisabledError();
    }
  }

  const kind: UserKind = isStaff ? 'staff' : patient ? 'patient' : 'customer';

  // Resolve tier and role
  const rawTier = patient?.custom_subscription_tier?.toLowerCase().trim();
  let tier: PatientTier = 'free';
  if (rawTier && (rawTier === 'vip' || rawTier === 'starter' || rawTier === 'intensive' || rawTier === 'elite')) {
    tier = rawTier as PatientTier;
  }

  const finalRole: UserRole = isStaff && staffRole ? staffRole : patient ? tier : 'customer';

  return {
    id: patient?.name || customer?.name || cleanEmail,
    email: cleanEmail,
    name: cleanName,
    role: finalRole,
    kind,
    staffRole,
    tier,
    patient_id: patient?.name || '',
    customer_id: customer?.name || '',
    ghost_member_id: ghostMemberId,
  };
}

/**
 * Full end-to-end verifier for client-side Google tokens (ID token or access token).
 */
export async function verifyGoogleTokenAndSync(token: string): Promise<NutriUser | null> {
  const profile = await verifyGoogleToken(token);
  if (!profile) return null;

  try {
    return await syncGoogleUserToERPAndGhost(profile);
  } catch (err) {
    if (err instanceof PortalAccountDisabledError) {
      return null;
    }
    throw err;
  }
}
